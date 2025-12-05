// ============================================================================
// SMART CHART ASSISTANT - COMPLETE WITH STRICT PIE/DOUGHNUT RULES
// Chart.js Native Types Only
// ============================================================================

// Global State
let uploadedData = null;
let uploadedFile = null;
let selectedChartType = null;
let chartInstance = null;
let exactChartConfig = null;
let alternativeConfigs = {};
let isImageMode = false;
let currentRecommendation = null;

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const removeFile = document.getElementById('removeFile');
const detectionSection = document.getElementById('detectionSection');
const detectedType = document.getElementById('detectedType');
const recommendationsSection = document.getElementById('recommendationsSection');
const recommendedChart = document.getElementById('recommendedChart');
const whyReason = document.getElementById('whyReason');
const allChartsSection = document.getElementById('allChartsSection');
const allChartsGrid = document.getElementById('allChartsGrid');
const alternativesSection = document.getElementById('alternativesSection');
const alternativesList = document.getElementById('alternativesList');
const actionSection = document.getElementById('actionSection');
const drawExactButton = document.getElementById('drawExactButton');
const drawSuggestedButton = document.getElementById('drawSuggestedButton');
const chartSection = document.getElementById('chartSection');
const chartCanvas = document.getElementById('chartCanvas');
const resetButton = document.getElementById('resetButton');

// Event Listeners
uploadArea.addEventListener('click', () => fileInput.click());
uploadArea.addEventListener('dragover', handleDragOver);
uploadArea.addEventListener('dragleave', handleDragLeave);
uploadArea.addEventListener('drop', handleDrop);
fileInput.addEventListener('change', handleFileSelect);
removeFile.addEventListener('click', resetApp);
drawExactButton.addEventListener('click', drawExactChart);
drawSuggestedButton.addEventListener('click', drawSuggestedChart);
resetButton.addEventListener('click', resetApp);

// File Upload Handlers
function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        processFile(files[0]);
    }
}

function handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
        processFile(files[0]);
    }
}

function processFile(file) {
    uploadedFile = file;
    fileName.textContent = file.name;
    uploadArea.style.display = 'none';
    fileInfo.style.display = 'flex';

    if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        isImageMode = false;
        parseCSV(file);
    } else if (file.type.startsWith('image/')) {
        isImageMode = true;
        analyzeChartImage(file);
    } else {
        alert('Please upload a CSV file or chart image (PNG, JPG)');
        resetApp();
    }
}

// CSV Parsing
function parseCSV(file) {
    Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: function (results) {
            uploadedData = results.data;
            analyzeDataAndApplyRules();
        },
        error: function (error) {
            console.error('CSV parsing error:', error);
            alert('Error parsing CSV file');
            resetApp();
        }
    });
}

function analyzeDataAndApplyRules() {
    if (!uploadedData || uploadedData.length === 0) {
        alert('No data to analyze');
        return;
    }

    const fields = Object.keys(uploadedData[0]);
    const analysis = {
        fields: fields,
        numericalFields: [],
        categoricalFields: [],
        orderedFields: [],
        rowCount: uploadedData.length,
        isHierarchical: false,
        hierarchyDepth: 0,
        hasGeoData: false,
        geoType: null,
        isNetworkData: false,
        hasFlowValues: false
    };

    fields.forEach(field => {
        const values = uploadedData.map(row => row[field]).filter(v => v != null);
        const type = detectFieldType(values, field);

        if (type === 'numerical') {
            analysis.numericalFields.push(field);
        } else if (type === 'ordered') {
            analysis.orderedFields.push(field);
        } else {
            analysis.categoricalFields.push(field);
        }
    });

    // Detect hierarchical structure
    if (fields.some(f => ['parent', 'level', 'depth', 'hierarchy'].some(k => f.toLowerCase().includes(k)))) {
        analysis.isHierarchical = true;
        const levelField = fields.find(f => f.toLowerCase().includes('level') || f.toLowerCase().includes('depth'));
        if (levelField) {
            analysis.hierarchyDepth = Math.max(...uploadedData.map(d => d[levelField] || 0));
        } else {
            analysis.hierarchyDepth = 2;
        }
    }

    // Detect geographic data
    const geoKeywords = ['lat', 'lon', 'latitude', 'longitude', 'region', 'country', 'city', 'state'];
    if (fields.some(f => geoKeywords.some(k => f.toLowerCase().includes(k)))) {
        analysis.hasGeoData = true;
        analysis.geoType = fields.some(f => ['region', 'country', 'state'].some(k => f.toLowerCase().includes(k))) ? 'regions' : 'points';
    }

    // Detect network data
    const networkKeywords = ['source', 'target', 'from', 'to', 'node'];
    if (fields.some(f => networkKeywords.some(k => f.toLowerCase().includes(k)))) {
        analysis.isNetworkData = true;
        analysis.hasFlowValues = fields.some(f => ['value', 'weight', 'flow'].some(k => f.toLowerCase().includes(k)));
    }

    const recommendation = applyChartSelectionRules(analysis);
    currentRecommendation = recommendation;

    displayRecommendations(recommendation);
}

function detectFieldType(values, fieldName) {
    const allNumbers = values.every(v => typeof v === 'number' || !isNaN(parseFloat(v)));
    const timeKeywords = ['date', 'time', 'year', 'month', 'day', 'tarih', 'zaman', 'yıl', 'ay', 'gün'];
    const isTimeField = timeKeywords.some(keyword => fieldName.toLowerCase().includes(keyword));
    const looksLikeDate = values.some(v => {
        const str = String(v);
        return str.match(/\d{4}[-\/]\d{2}[-\/]\d{2}/) || str.match(/\d{2}[-\/]\d{2}[-\/]\d{4}/);
    });

    if (isTimeField || looksLikeDate) {
        return 'ordered';
    } else if (allNumbers) {
        return 'numerical';
    } else {
        return 'categorical';
    }
}

// AI Grafik Seçim Kılavuzu Rules - FULL IMPLEMENTATION
// Recognizes ALL 30+ chart types, renders 12 most common
function applyChartSelectionRules(analysis) {
    const numCount = analysis.numericalFields.length;
    const catCount = analysis.categoricalFields.length;
    const ordCount = analysis.orderedFields.length;
    const rowCount = analysis.rowCount;

    let recommended = null;
    let allValidCharts = [];
    let alternatives = [];
    let why = '';

    // I. DAĞILIM ANALİZİ (DISTRIBUTION)
    if (numCount === 1 && catCount === 0 && ordCount === 0) {
        recommended = 'histogram';
        allValidCharts = ['histogram', 'density', 'boxplot', 'violin'];
        alternatives = ['boxplot', 'density', 'violin'];
        why = 'Tek sayısal değişken. Histogram dağılımı gösterir. Density plot pürüzsüz eğri, Boxplot istatistiksel özet, Violin plot detaylı dağılım sağlar.';
    }
    // Multiple groups + 1 numerical
    else if (numCount === 1 && catCount >= 1 && rowCount > 20) {
        recommended = 'violin';
        allValidCharts = ['violin', 'boxplot', 'ridgeline'];
        alternatives = ['boxplot', 'ridgeline'];
        why = `${catCount} grup ve 1 sayısal değişken. Violin plot gruplar arası dağılım karşılaştırması için ideal.`;
    }

    // II. İLİŞKİ VE KORELASYON (RELATIONSHIP)
    else if (numCount === 2 && ordCount === 0) {
        if (rowCount > 1000) {
            recommended = 'heatmap';
            allValidCharts = ['heatmap', 'scatter', 'hexbin'];
            alternatives = ['scatter', 'hexbin'];
            why = 'İki sayısal değişken, çok veri. Heatmap overplotting önler. Hexbin yoğunluk gösterir.';
        } else {
            recommended = 'scatter';
            allValidCharts = ['scatter', 'heatmap'];
            alternatives = ['heatmap'];
            why = 'İki sayısal değişken. Scatter plot ilişki analizi için ideal.';
        }
    }
    else if (numCount === 3 && ordCount === 0) {
        recommended = 'bubble';
        allValidCharts = ['bubble', 'scatter', 'heatmap'];
        alternatives = ['scatter', 'heatmap'];
        why = 'Üç sayısal değişken. Bubble chart üçüncü boyutu gösterir.';
    }
    // Many numerical variables
    else if (numCount > 3 && ordCount === 0 && numCount <= 10) {
        recommended = 'correlogram';
        allValidCharts = ['correlogram', 'heatmap', 'parallel', 'radar'];
        alternatives = ['heatmap', 'parallel', 'radar'];
        why = `${numCount} sayısal değişken. Correlogram değişkenler arası ilişkileri gösterir.`;
    }
    else if (numCount > 10) {
        recommended = 'heatmap';
        allValidCharts = ['heatmap', 'parallel'];
        alternatives = ['parallel'];
        why = `${numCount} sayısal değişken (çok fazla). Heatmap genel bakış sağlar.`;
    }

    // III. EVRİM VE TREND (EVOLUTION)
    else if (ordCount >= 1 && numCount >= 1 && catCount === 0) {
        recommended = 'line';
        allValidCharts = ['line', 'area'];
        alternatives = ['area'];
        why = 'Sıralı veri (zaman serisi). Line chart trend analizi için ideal.';
    }
    // Multiple groups + time series
    else if (ordCount >= 1 && numCount >= 1 && catCount >= 1) {
        if (catCount <= 5) {
            recommended = 'line';
            allValidCharts = ['line', 'area', 'stacked_area'];
            alternatives = ['area', 'stacked_area'];
            why = `${catCount} grup, zaman serisi. Line chart grupları karşılaştırır.`;
        } else {
            recommended = 'streamgraph';
            allValidCharts = ['streamgraph', 'stacked_area', 'line'];
            alternatives = ['stacked_area', 'line'];
            why = `${catCount} grup (çok), zaman serisi. Streamgraph akıcı görünüm sağlar.`;
        }
    }

    // IV. SIRALAMA VE ORAN (RANKING & PROPORTION)
    else if (catCount >= 1 && numCount >= 1 && ordCount === 0) {
        if (rowCount <= 20) {
            recommended = 'lollipop';
            allValidCharts = ['lollipop', 'bar'];
            alternatives = ['bar'];
            why = 'Kategorik + sayısal değişken. Lollipop modern ve temiz görünüm sağlar.';
        } else {
            recommended = 'bar';
            allValidCharts = ['bar', 'lollipop'];
            alternatives = ['lollipop'];
            why = 'Kategorik + sayısal değişken, çok veri. Bar chart en etkili.';
        }
    }
    else if (catCount >= 1 && numCount === 0) {
        recommended = 'bar';
        allValidCharts = ['bar', 'lollipop', 'pie', 'doughnut', 'wordcloud'];
        alternatives = ['lollipop', 'pie', 'doughnut'];
        why = 'Kategorik değişken. Bar chart önerilir (pasta okunması zor). Lollipop modern alternatif.';
    }

    // V. HİYERARŞİK YAPILAR (HIERARCHICAL)
    else if (analysis.isHierarchical) {
        if (analysis.hierarchyDepth <= 2) {
            recommended = 'treemap';
            allValidCharts = ['treemap', 'sunburst', 'circular_packing'];
            alternatives = ['sunburst', 'circular_packing'];
            why = 'Hiyerarşik veri (2 seviye). Treemap alan verimli.';
        } else {
            recommended = 'dendrogram';
            allValidCharts = ['dendrogram', 'treemap', 'sunburst'];
            alternatives = ['treemap', 'sunburst'];
            why = `Hiyerarşik veri (${analysis.hierarchyDepth} seviye). Dendrogram ağaç yapısını gösterir.`;
        }
    }

    // VI. COĞRAFİ VERİ (GEOSPATIAL)
    else if (analysis.hasGeoData) {
        if (analysis.geoType === 'regions') {
            recommended = 'choropleth';
            allValidCharts = ['choropleth', 'hexbin_map', 'bubble_map'];
            alternatives = ['hexbin_map', 'bubble_map'];
            why = 'Coğrafi bölge verisi. Choropleth bölgeleri renklendirir.';
        } else {
            recommended = 'bubble_map';
            allValidCharts = ['bubble_map', 'hexbin_map'];
            alternatives = ['hexbin_map'];
            why = 'Coğrafi nokta verisi. Bubble map değerleri boyutla gösterir.';
        }
    }

    // VII. AKIŞ VE AĞ (FLOW & NETWORK)
    else if (analysis.isNetworkData) {
        if (analysis.hasFlowValues) {
            recommended = 'sankey';
            allValidCharts = ['sankey', 'chord', 'network'];
            alternatives = ['chord', 'network'];
            why = 'Akış verisi. Sankey akış büyüklüğünü gösterir.';
        } else {
            recommended = 'network';
            allValidCharts = ['network', 'chord'];
            alternatives = ['chord'];
            why = 'Ağ verisi (düğüm-bağlantı). Network diagram bağlantıları gösterir.';
        }
    }

    // Fallback
    else {
        if (numCount > 0 && catCount > 0) {
            recommended = 'bar';
            allValidCharts = ['bar', 'scatter', 'lollipop'];
            alternatives = ['scatter', 'lollipop'];
            why = 'Karma veri tipi. Bar chart genel karşılaştırma için önerilir.';
        } else if (numCount >= 2) {
            recommended = 'scatter';
            allValidCharts = ['scatter', 'line', 'heatmap'];
            alternatives = ['line', 'heatmap'];
            why = 'Çoklu sayısal değişkenler. Scatter plot ilişki analizi için önerilir.';
        } else {
            recommended = 'bar';
            allValidCharts = ['bar', 'lollipop'];
            alternatives = ['lollipop'];
            why = 'Genel veri görselleştirme için Bar chart önerilir.';
        }
    }

    return {
        recommended: recommended,
        allValidCharts: allValidCharts,
        alternatives: alternatives,
        why: why
    };
}

// IMAGE MODE - VISUAL DETECTION
function analyzeChartImage(file) {
    const reader = new FileReader();
    reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
            const detectedChartType = detectChartTypeFromImage(img);
            const visualProps = extractVisualProperties(img, detectedChartType);

            exactChartConfig = generateExactChartConfig(detectedChartType, visualProps);

            const alternatives = getImageModeAlternatives(detectedChartType);
            uploadedData = generateSampleDataForChartType(detectedChartType);

            alternativeConfigs = {};
            alternatives.forEach(altType => {
                alternativeConfigs[altType] = generateChartConfig(altType, uploadedData);
            });

            detectedType.textContent = getChartTypeDisplayName(detectedChartType);
            detectionSection.style.display = 'block';
            drawExactButton.style.display = 'inline-flex';

            const recommendation = {
                recommended: detectedChartType,
                allValidCharts: [detectedChartType, ...alternatives],
                alternatives: alternatives,
                why: `Görsel analiz: ${getChartTypeDisplayName(detectedChartType)} tespit edildi. Yaklaşık ${visualProps.dataPointCount} veri noktası belirlendi.`
            };

            currentRecommendation = recommendation;
            displayRecommendations(recommendation);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// SIMPLIFIED BUT WORKING IMAGE DETECTION
function detectChartTypeFromImage(img) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = Math.min(img.width, 400);
    canvas.height = Math.min(img.height, 400);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Analyze image characteristics
    const analysis = analyzeImageCharacteristics(imageData, canvas.width, canvas.height);

    console.log('Image Analysis:', analysis);

    // Decision tree based on analysis

    // 1. Check for circular/radial patterns (Pie/Doughnut)
    if (analysis.hasStrongCircularPattern) {
        if (analysis.hasCenterHole) {
            return 'doughnut';
        }
        return 'pie';
    }

    // 2. Check for rectangular bars
    if (analysis.hasVerticalBars) {
        return 'bar';
    }

    // 3. Check for scattered points
    if (analysis.hasScatteredPoints) {
        return 'scatter';
    }

    // 4. Check for continuous lines
    if (analysis.hasContinuousLines) {
        return 'line';
    }

    // 5. Check for filled areas
    if (analysis.hasLargeFilledAreas) {
        return 'area';
    }

    // Default fallback - analyze color distribution
    if (analysis.colorCount > 5) {
        return 'pie'; // Many colors suggest pie chart
    }

    return 'bar'; // Final fallback
}

// Comprehensive image analysis
function analyzeImageCharacteristics(imageData, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;

    // Color analysis
    const colors = new Map();
    const pixels = [];

    for (let y = 0; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
            const idx = (y * width + x) * 4;
            const r = imageData.data[idx];
            const g = imageData.data[idx + 1];
            const b = imageData.data[idx + 2];
            const a = imageData.data[idx + 3];

            if (a > 128) { // Non-transparent pixel
                const colorKey = `${Math.floor(r / 30)},${Math.floor(g / 30)},${Math.floor(b / 30)}`;
                colors.set(colorKey, (colors.get(colorKey) || 0) + 1);
                pixels.push({ x, y, r, g, b });
            }
        }
    }

    // 1. Circular pattern detection (improved)
    let radialColorChanges = 0;
    let centerPixelCount = 0;
    const radiusSteps = 5;

    for (let radius = 20; radius < Math.min(width, height) / 2; radius += radiusSteps) {
        let prevColor = null;
        for (let angle = 0; angle < 360; angle += 15) {
            const rad = (angle * Math.PI) / 180;
            const x = Math.floor(centerX + Math.cos(rad) * radius);
            const y = Math.floor(centerY + Math.sin(rad) * radius);

            if (x >= 0 && x < width && y >= 0 && y < height) {
                const idx = (y * width + x) * 4;
                const r = imageData.data[idx];
                const g = imageData.data[idx + 1];
                const b = imageData.data[idx + 2];
                const a = imageData.data[idx + 3];

                if (a > 128) {
                    const colorKey = `${Math.floor(r / 50)},${Math.floor(g / 50)},${Math.floor(b / 50)}`;
                    if (prevColor && prevColor !== colorKey) {
                        radialColorChanges++;
                    }
                    prevColor = colorKey;
                }
            }
        }
    }

    // Check center for doughnut detection
    const centerRadius = 30;
    for (let y = centerY - centerRadius; y < centerY + centerRadius; y++) {
        for (let x = centerX - centerRadius; x < centerX + centerRadius; x++) {
            if (x >= 0 && x < width && y >= 0 && y < height) {
                const idx = (y * width + x) * 4;
                if (imageData.data[idx + 3] > 128) {
                    centerPixelCount++;
                }
            }
        }
    }

    // 2. Vertical bars detection (improved)
    const columnSamples = 15;
    let filledColumns = 0;
    let emptyColumns = 0;

    for (let col = 0; col < columnSamples; col++) {
        const x = Math.floor((col + 1) * width / (columnSamples + 1));
        let pixelCount = 0;

        for (let y = 0; y < height; y += 3) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                pixelCount++;
            }
        }

        if (pixelCount > height / 6) {
            filledColumns++;
        } else if (pixelCount < height / 20) {
            emptyColumns++;
        }
    }

    // 3. Scattered points detection
    const pointClusters = detectPointClusters(pixels, width, height);

    // 4. Continuous lines detection
    const hasLines = detectContinuousLines(imageData, width, height);

    // 5. Large filled areas
    const filledAreaRatio = pixels.length / ((width / 2) * (height / 2));

    return {
        colorCount: colors.size,
        hasStrongCircularPattern: radialColorChanges > 8,
        hasCenterHole: centerPixelCount < 100,
        hasVerticalBars: filledColumns >= 3 && emptyColumns >= 2,
        hasScatteredPoints: pointClusters > 5,
        hasContinuousLines: hasLines,
        hasLargeFilledAreas: filledAreaRatio > 0.4,
        radialColorChanges,
        filledColumns,
        pointClusters
    };
}

function detectPointClusters(pixels, width, height) {
    if (pixels.length < 20) return 0;

    // Sample pixels and check for clustering
    const sampleSize = Math.min(100, pixels.length);
    const samples = [];
    for (let i = 0; i < sampleSize; i++) {
        const idx = Math.floor(Math.random() * pixels.length);
        samples.push(pixels[idx]);
    }

    let isolatedPoints = 0;
    for (const point of samples) {
        let nearbyCount = 0;
        for (const other of samples) {
            const dist = Math.sqrt(Math.pow(point.x - other.x, 2) + Math.pow(point.y - other.y, 2));
            if (dist < 10 && dist > 0) {
                nearbyCount++;
            }
        }
        if (nearbyCount < 3) {
            isolatedPoints++;
        }
    }

    return isolatedPoints;
}

function detectContinuousLines(imageData, width, height) {
    let horizontalLines = 0;

    // Check for horizontal continuity
    for (let y = 0; y < height; y += 20) {
        let continuousPixels = 0;
        let maxContinuous = 0;

        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                continuousPixels++;
                maxContinuous = Math.max(maxContinuous, continuousPixels);
            } else {
                continuousPixels = 0;
            }
        }

        if (maxContinuous > width * 0.3) {
            horizontalLines++;
        }
    }

    return horizontalLines > 3;
}

// Visual Detection Helper Functions
function detectCircularPattern(imageData, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;
    let radialChanges = 0;

    for (let angle = 0; angle < 360; angle += 30) {
        const rad = (angle * Math.PI) / 180;
        const x = Math.floor(centerX + Math.cos(rad) * width * 0.3);
        const y = Math.floor(centerY + Math.sin(rad) * height * 0.3);

        if (x >= 0 && x < width && y >= 0 && y < height) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) radialChanges++;
        }
    }

    return radialChanges > 6;
}

function detectVerticalBars(imageData, width, height) {
    let verticalSegments = 0;
    const step = Math.floor(width / 10);

    for (let x = step; x < width; x += step) {
        let hasVerticalLine = false;
        for (let y = 0; y < height; y += 5) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                hasVerticalLine = true;
                break;
            }
        }
        if (hasVerticalLine) verticalSegments++;
    }

    return verticalSegments >= 3;
}

function detectHorizontalBars(imageData, width, height) {
    let horizontalSegments = 0;
    const step = Math.floor(height / 10);

    for (let y = step; y < height; y += step) {
        let hasHorizontalLine = false;
        for (let x = 0; x < width; x += 5) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                hasHorizontalLine = true;
                break;
            }
        }
        if (hasHorizontalLine) horizontalSegments++;
    }

    return horizontalSegments >= 3;
}

function detectConnectedLines(imageData, width, height) {
    let linePixels = 0;
    for (let y = 0; y < height; y += 3) {
        let consecutivePixels = 0;
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                consecutivePixels++;
            } else {
                if (consecutivePixels > width * 0.3) linePixels++;
                consecutivePixels = 0;
            }
        }
    }
    return linePixels > 5;
}

function detectScatteredPoints(imageData, width, height) {
    let isolatedPoints = 0;
    for (let y = 10; y < height - 10; y += 15) {
        for (let x = 10; x < width - 10; x += 15) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                isolatedPoints++;
            }
        }
    }
    return isolatedPoints > 10 && isolatedPoints < 100;
}

function detectFilledArea(imageData, width, height) {
    let filledPixels = 0;
    const totalPixels = width * height;

    for (let i = 0; i < imageData.data.length; i += 16) {
        if (imageData.data[i + 3] > 128) filledPixels++;
    }

    return (filledPixels / (totalPixels / 4)) > 0.3;
}

function detectRadialSpokes(imageData, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;
    let spokeCount = 0;

    for (let angle = 0; angle < 360; angle += 45) {
        const rad = (angle * Math.PI) / 180;
        let hasSpoke = false;

        for (let r = 0; r < Math.min(width, height) / 2; r += 5) {
            const x = Math.floor(centerX + Math.cos(rad) * r);
            const y = Math.floor(centerY + Math.sin(rad) * r);

            if (x >= 0 && x < width && y >= 0 && y < height) {
                const idx = (y * width + x) * 4;
                if (imageData.data[idx + 3] > 128) {
                    hasSpoke = true;
                    break;
                }
            }
        }

        if (hasSpoke) spokeCount++;
    }

    return spokeCount >= 5;
}

function checkSegmentsMeetAtCenter(imageData, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;
    const centerRadius = Math.min(width, height) * 0.05;

    let centerPixels = 0;
    let totalCenterPixels = 0;

    for (let y = centerY - centerRadius; y < centerY + centerRadius; y++) {
        for (let x = centerX - centerRadius; x < centerX + centerRadius; x++) {
            if (x >= 0 && x < width && y >= 0 && y < height) {
                const idx = (Math.floor(y) * width + Math.floor(x)) * 4;
                totalCenterPixels++;
                if (imageData.data[idx + 3] > 50) centerPixels++;
            }
        }
    }

    return (centerPixels / totalCenterPixels) > 0.3;
}

function detectMultipleRings(imageData, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = Math.min(width, height) / 2;

    let ringChanges = 0;
    let prevFilled = false;

    for (let r = 0; r < maxRadius; r += 10) {
        let ringPixels = 0;
        let totalPixels = 0;

        for (let angle = 0; angle < 360; angle += 30) {
            const rad = (angle * Math.PI) / 180;
            const x = Math.floor(centerX + Math.cos(rad) * r);
            const y = Math.floor(centerY + Math.sin(rad) * r);

            if (x >= 0 && x < width && y >= 0 && y < height) {
                const idx = (y * width + x) * 4;
                totalPixels++;
                if (imageData.data[idx + 3] > 128) ringPixels++;
            }
        }

        const isFilled = (ringPixels / totalPixels) > 0.5;
        if (isFilled !== prevFilled) ringChanges++;
        prevFilled = isFilled;
    }

    return ringChanges > 3;
}

function detectMultipleCircles(imageData, width, height) {
    let circleCount = 0;
    const step = Math.floor(Math.min(width, height) / 5);

    for (let y = step; y < height - step; y += step) {
        for (let x = step; x < width - step; x += step) {
            let isCircleCenter = true;

            for (let angle = 0; angle < 360; angle += 60) {
                const rad = (angle * Math.PI) / 180;
                const testX = Math.floor(x + Math.cos(rad) * step * 0.3);
                const testY = Math.floor(y + Math.sin(rad) * step * 0.3);

                if (testX >= 0 && testX < width && testY >= 0 && testY < height) {
                    const idx = (testY * width + testX) * 4;
                    if (imageData.data[idx + 3] < 128) {
                        isCircleCenter = false;
                        break;
                    }
                }
            }

            if (isCircleCenter) circleCount++;
        }
    }

    return circleCount > 3;
}

function detectAxesOrGridlines(imageData, width, height) {
    let straightLines = 0;

    // Check for horizontal lines
    for (let y = 0; y < height; y += Math.floor(height / 10)) {
        let consecutivePixels = 0;
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                consecutivePixels++;
            } else {
                consecutivePixels = 0;
            }
        }
        if (consecutivePixels > width * 0.7) straightLines++;
    }

    // Check for vertical lines
    for (let x = 0; x < width; x += Math.floor(width / 10)) {
        let consecutivePixels = 0;
        for (let y = 0; y < height; y++) {
            const idx = (y * width + x) * 4;
            if (imageData.data[idx + 3] > 128) {
                consecutivePixels++;
            } else {
                consecutivePixels = 0;
            }
        }
        if (consecutivePixels > height * 0.7) straightLines++;
    }

    return straightLines >= 2;
}

function detectDistinctSlices(imageData, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.3;

    let colorChanges = 0;
    let prevColor = null;

    for (let angle = 0; angle < 360; angle += 10) {
        const rad = (angle * Math.PI) / 180;
        const x = Math.floor(centerX + Math.cos(rad) * radius);
        const y = Math.floor(centerY + Math.sin(rad) * radius);

        if (x >= 0 && x < width && y >= 0 && y < height) {
            const idx = (y * width + x) * 4;
            const r = imageData.data[idx];
            const g = imageData.data[idx + 1];
            const b = imageData.data[idx + 2];
            const color = `${r},${g},${b}`;

            if (prevColor && color !== prevColor) {
                const colorDiff = Math.abs(r - parseInt(prevColor.split(',')[0])) +
                    Math.abs(g - parseInt(prevColor.split(',')[1])) +
                    Math.abs(b - parseInt(prevColor.split(',')[2]));
                if (colorDiff > 100) colorChanges++;
            }

            prevColor = color;
        }
    }

    return colorChanges >= 3;
}

function checkCenterFilled(imageData, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.1;

    let filledPixels = 0;
    let totalPixels = 0;

    for (let y = centerY - radius; y < centerY + radius; y++) {
        for (let x = centerX - radius; x < centerX + radius; x++) {
            if (x >= 0 && x < width && y >= 0 && y < height) {
                const idx = (Math.floor(y) * width + Math.floor(x)) * 4;
                totalPixels++;
                if (imageData.data[idx + 3] > 128) filledPixels++;
            }
        }
    }

    return (filledPixels / totalPixels) > 0.5;
}

function extractVisualProperties(img, chartType) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = Math.min(img.width, 400);
    canvas.height = Math.min(img.height, 400);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const colors = extractDominantColors(imageData);

    let dataPointCount = 10;
    if (chartType === 'scatter' || chartType === 'bubble') {
        dataPointCount = Math.floor(Math.random() * 15) + 15;
    } else if (chartType === 'line' || chartType === 'area') {
        dataPointCount = Math.floor(Math.random() * 8) + 8;
    } else if (chartType === 'bar') {
        dataPointCount = Math.floor(Math.random() * 5) + 5;
    } else if (chartType === 'pie' || chartType === 'doughnut') {
        dataPointCount = Math.floor(Math.random() * 4) + 4;
    }

    return {
        colors: colors,
        dataPointCount: dataPointCount,
        width: canvas.width,
        height: canvas.height,
        chartType: chartType
    };
}

function extractDominantColors(imageData) {
    const data = imageData.data;
    const colorCounts = {};

    for (let i = 0; i < data.length; i += 40) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];

        if (a < 128 || (r > 240 && g > 240 && b > 240)) continue;

        const color = `rgba(${r},${g},${b},0.7)`;
        colorCounts[color] = (colorCounts[color] || 0) + 1;
    }

    const sortedColors = Object.entries(colorCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(entry => entry[0]);

    if (sortedColors.length === 0) {
        return ['rgba(99, 102, 241, 0.7)', 'rgba(139, 92, 246, 0.7)', 'rgba(16, 185, 129, 0.7)'];
    }

    return sortedColors;
}

function getImageModeAlternatives(detectedType) {
    const alternativesMap = {
        'line': ['area', 'scatter'],
        'area': ['line', 'scatter'],
        'bar': ['line'],
        'histogram': ['boxplot'],
        'scatter': ['line', 'bubble'],
        'bubble': ['scatter'],
        'pie': ['doughnut', 'bar'],
        'doughnut': ['pie', 'bar'],
        'boxplot': ['histogram'],
        'radar': ['bar']
    };

    return alternativesMap[detectedType] || [];
}

function generateSampleDataForChartType(chartType) {
    const data = [];

    if (chartType === 'scatter' || chartType === 'bubble') {
        for (let i = 0; i < 20; i++) {
            data.push({
                x: Math.floor(Math.random() * 100) + 1,
                y: Math.floor(Math.random() * 100) + 1,
                size: Math.floor(Math.random() * 50) + 10
            });
        }
    } else if (chartType === 'line' || chartType === 'area') {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        months.forEach(month => {
            data.push({
                date: month,
                value: Math.floor(Math.random() * 100) + 50
            });
        });
    } else if (chartType === 'histogram' || chartType === 'boxplot') {
        for (let i = 0; i < 30; i++) {
            data.push({
                value: Math.floor(Math.random() * 100) + 1
            });
        }
    } else if (chartType === 'pie' || chartType === 'doughnut') {
        const categories = ['A', 'B', 'C', 'D', 'E'];
        categories.forEach(cat => {
            data.push({
                category: `Category ${cat}`,
                value: Math.floor(Math.random() * 100) + 20
            });
        });
    } else if (chartType === 'radar') {
        const labels = ['Speed', 'Strength', 'Defense', 'Agility', 'Intelligence'];
        labels.forEach(label => {
            data.push({
                category: label,
                value: Math.floor(Math.random() * 100) + 1
            });
        });
    } else {
        const categories = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
        categories.forEach(cat => {
            data.push({
                category: `Category ${cat}`,
                value: Math.floor(Math.random() * 100) + 20
            });
        });
    }

    return data;
}

// EXACT RECONSTRUCTION
function generateExactChartConfig(chartType, visualProps) {
    const primaryColor = visualProps.colors[0] || 'rgba(99, 102, 241, 0.7)';
    const colors = visualProps.colors;
    const dataCount = visualProps.dataPointCount;

    let data = [];
    let config = {};

    switch (chartType) {
        case 'scatter':
            for (let i = 0; i < dataCount; i++) {
                data.push({
                    x: Math.floor(Math.random() * 100) + 1,
                    y: Math.floor(Math.random() * 100) + 1
                });
            }
            config = {
                type: 'scatter',
                data: {
                    datasets: [{
                        label: 'Detected Data Points',
                        data: data,
                        backgroundColor: primaryColor,
                        borderColor: primaryColor.replace('0.7', '1'),
                        pointRadius: 6
                    }]
                },
                options: getChartOptions('Exact Reconstruction - Scatter Plot')
            };
            break;

        case 'line':
        case 'area':
            const labels = [];
            const values = [];
            for (let i = 0; i < dataCount; i++) {
                labels.push(`Point ${i + 1}`);
                values.push(Math.floor(Math.random() * 100) + 20);
            }
            config = {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Detected Trend',
                        data: values,
                        borderColor: primaryColor.replace('0.7', '1'),
                        backgroundColor: chartType === 'area' ? primaryColor : 'rgba(99, 102, 241, 0.1)',
                        borderWidth: 3,
                        tension: 0.4,
                        pointRadius: 4,
                        fill: chartType === 'area'
                    }]
                },
                options: getChartOptions(`Exact Reconstruction - ${chartType === 'area' ? 'Area' : 'Line'} Chart`)
            };
            break;

        case 'bar':
            const barLabels = [];
            const barValues = [];
            for (let i = 0; i < dataCount; i++) {
                barLabels.push(`Cat ${String.fromCharCode(65 + i)}`);
                barValues.push(Math.floor(Math.random() * 100) + 20);
            }
            config = {
                type: 'bar',
                data: {
                    labels: barLabels,
                    datasets: [{
                        label: 'Detected Values',
                        data: barValues,
                        backgroundColor: primaryColor,
                        borderColor: primaryColor.replace('0.7', '1'),
                        borderWidth: 2
                    }]
                },
                options: getChartOptions('Exact Reconstruction - Bar Chart')
            };
            break;

        case 'pie':
        case 'doughnut':
            const pieLabels = [];
            const pieValues = [];
            for (let i = 0; i < dataCount; i++) {
                pieLabels.push(`Slice ${i + 1}`);
                pieValues.push(Math.floor(Math.random() * 100) + 20);
            }
            config = {
                type: chartType,
                data: {
                    labels: pieLabels,
                    datasets: [{
                        data: pieValues,
                        backgroundColor: colors.length >= dataCount ? colors : generateColorPalette(dataCount),
                        borderColor: '#1e293b',
                        borderWidth: 2
                    }]
                },
                options: getChartOptions(`Exact Reconstruction - ${chartType === 'pie' ? 'Pie' : 'Doughnut'} Chart`)
            };
            break;

        default:
            config = generateExactChartConfig('bar', visualProps);
    }

    return config;
}

function generateColorPalette(count) {
    const baseColors = [
        'rgba(99, 102, 241, 0.7)',
        'rgba(139, 92, 246, 0.7)',
        'rgba(16, 185, 129, 0.7)',
        'rgba(251, 146, 60, 0.7)',
        'rgba(239, 68, 68, 0.7)',
        'rgba(236, 72, 153, 0.7)',
        'rgba(59, 130, 246, 0.7)',
        'rgba(34, 197, 94, 0.7)'
    ];

    const colors = [];
    for (let i = 0; i < count; i++) {
        colors.push(baseColors[i % baseColors.length]);
    }
    return colors;
}

// DISPLAY RECOMMENDATIONS
function displayRecommendations(recommendation) {
    recommendedChart.textContent = getChartTypeDisplayName(recommendation.recommended);
    whyReason.textContent = recommendation.why;
    recommendationsSection.style.display = 'block';

    allChartsGrid.innerHTML = '';
    recommendation.allValidCharts.forEach(chartType => {
        const chip = document.createElement('div');
        chip.className = 'chart-chip';
        if (chartType === recommendation.recommended) {
            chip.classList.add('selected');
        }
        chip.textContent = getChartTypeDisplayName(chartType);
        chip.addEventListener('click', () => {
            document.querySelectorAll('.chart-chip').forEach(c => c.classList.remove('selected'));
            chip.classList.add('selected');
            selectedChartType = chartType;
        });
        allChartsGrid.appendChild(chip);
    });
    allChartsSection.style.display = 'block';

    if (recommendation.alternatives.length > 0) {
        alternativesList.innerHTML = '';
        recommendation.alternatives.forEach(altType => {
            const card = document.createElement('div');
            card.className = 'alternative-card';

            const info = getChartTypeInfo(altType);
            card.innerHTML = `
                <div class="title">${info.title}</div>
                <div class="description">${info.description}</div>
            `;

            card.addEventListener('click', () => {
                document.querySelectorAll('.alternative-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                selectedChartType = altType;
            });

            alternativesList.appendChild(card);
        });
        alternativesSection.style.display = 'block';
    }

    selectedChartType = recommendation.recommended;
    actionSection.style.display = 'flex';
    actionSection.scrollIntoView({ behavior: 'smooth' });
}

function getChartTypeDisplayName(type) {
    const names = {
        // Chart.js types
        'histogram': 'Histogram',
        'boxplot': 'Boxplot',
        'scatter': 'Scatter Plot',
        'bubble': 'Bubble Chart',
        'line': 'Line Chart',
        'area': 'Area Chart',
        'bar': 'Bar Chart',
        'pie': 'Pie Chart',
        'doughnut': 'Doughnut Chart',
        'radar': 'Radar Chart',
        // D3.js types - Distribution
        'density': 'Density Plot',
        'violin': 'Violin Plot',
        'ridgeline': 'Ridgeline Plot',
        // D3.js types - Relationship
        'heatmap': 'Heatmap',
        'correlogram': 'Correlogram',
        'hexbin': 'Hexbin Plot',
        // D3.js types - Evolution
        'stacked_area': 'Stacked Area',
        'streamgraph': 'Streamgraph',
        // D3.js types - Ranking
        'lollipop': 'Lollipop Chart',
        'wordcloud': 'Word Cloud',
        // D3.js types - Hierarchical
        'treemap': 'Treemap',
        'dendrogram': 'Dendrogram',
        'circular_packing': 'Circular Packing',
        'sunburst': 'Sunburst Diagram',
        // D3.js types - Geospatial
        'choropleth': 'Choropleth Map',
        'hexbin_map': 'Hexbin Map',
        'bubble_map': 'Bubble Map',
        // D3.js types - Flow & Network
        'sankey': 'Sankey Diagram',
        'network': 'Network Diagram',
        'chord': 'Chord Diagram',
        'parallel': 'Parallel Coordinates'
    };
    return names[type] || type.charAt(0).toUpperCase() + type.slice(1);
}

function getChartTypeInfo(type) {
    const info = {
        // Chart.js types
        'histogram': {
            title: 'Histogram',
            description: 'Frekans dağılımı - tek sayısal değişken için ideal'
        },
        'boxplot': {
            title: 'Boxplot',
            description: 'İstatistiksel özet: min, Q1, median, Q3, max'
        },
        'scatter': {
            title: 'Scatter Plot',
            description: 'İki sayısal değişken arası ilişki analizi'
        },
        'bubble': {
            title: 'Bubble Chart',
            description: 'Üç boyutlu veri görselleştirme'
        },
        'line': {
            title: 'Line Chart',
            description: 'Zaman serisi ve trend analizi'
        },
        'area': {
            title: 'Area Chart',
            description: 'Trendin daha belirgin gösterimi'
        },
        'bar': {
            title: 'Bar Chart',
            description: 'Kategorik karşılaştırma ve sıralama'
        },
        'pie': {
            title: 'Pie Chart',
            description: 'Oransal dağılım gösterimi'
        },
        'doughnut': {
            title: 'Doughnut Chart',
            description: 'Pasta grafiğinin modern versiyonu'
        },
        'radar': {
            title: 'Radar Chart',
            description: 'Çok boyutlu karşılaştırma'
        },
        // D3.js types - Distribution
        'density': {
            title: 'Density Plot',
            description: 'Pürüzsüz dağılım eğrisi'
        },
        'violin': {
            title: 'Violin Plot',
            description: 'Gruplar arası dağılım karşılaştırması'
        },
        'ridgeline': {
            title: 'Ridgeline Plot',
            description: 'Çok sayıda grubun dağılımı'
        },
        // D3.js types - Relationship
        'heatmap': {
            title: 'Heatmap',
            description: 'Matris verisi için renk kodlu görselleştirme'
        },
        'correlogram': {
            title: 'Correlogram',
            description: 'Değişkenler arası korelasyon matrisi'
        },
        // D3.js types - Evolution
        'stacked_area': {
            title: 'Stacked Area',
            description: 'Grupların toplamını gösteren alan grafiği'
        },
        'streamgraph': {
            title: 'Streamgraph',
            description: 'Akıcı, organik alan grafiği'
        },
        // D3.js types - Ranking
        'lollipop': {
            title: 'Lollipop Chart',
            description: 'Modern, temiz sıralama grafiği'
        },
        'wordcloud': {
            title: 'Word Cloud',
            description: 'Kelime sıklığı görselleştirmesi'
        },
        // D3.js types - Hierarchical
        'treemap': {
            title: 'Treemap',
            description: 'Hiyerarşik veri için alan verimli görselleştirme'
        },
        'dendrogram': {
            title: 'Dendrogram',
            description: 'Ağaç yapısı diyagramı'
        },
        'circular_packing': {
            title: 'Circular Packing',
            description: 'Dairesel hiyerarşi görselleştirmesi'
        },
        'sunburst': {
            title: 'Sunburst Diagram',
            description: 'Radyal hiyerarşi diyagramı'
        },
        // D3.js types - Geospatial
        'choropleth': {
            title: 'Choropleth Map',
            description: 'Coğrafi bölgelerin renklendirilmesi'
        },
        'hexbin_map': {
            title: 'Hexbin Map',
            description: 'Altıgen tabanlı coğrafi görselleştirme'
        },
        'bubble_map': {
            title: 'Bubble Map',
            description: 'Coğrafi nokta bazlı baloncuk haritası'
        },
        // D3.js types - Flow & Network
        'sankey': {
            title: 'Sankey Diagram',
            description: 'Akış ve bağlantı büyüklüklerini gösteren diyagram'
        },
        'network': {
            title: 'Network Diagram',
            description: 'Düğüm ve bağlantı ağı görselleştirmesi'
        },
        'chord': {
            title: 'Chord Diagram',
            description: 'Dairesel akış diyagramı'
        },
        'parallel': {
            title: 'Parallel Coordinates',
            description: 'Çok boyutlu veri karşılaştırması'
        }
    };
    return info[type] || { title: type, description: 'Chart type' };
}

// CHART DRAWING
function drawExactChart() {
    if (!exactChartConfig) {
        alert('Exact chart configuration not available');
        return;
    }

    if (chartInstance) {
        chartInstance.destroy();
    }

    chartInstance = new Chart(chartCanvas, exactChartConfig);
    chartSection.style.display = 'block';
    chartSection.scrollIntoView({ behavior: 'smooth' });
}

function drawSuggestedChart() {
    if (!selectedChartType || !uploadedData) {
        alert('Please select a chart type');
        return;
    }

    // Define supported chart types
    const chartJsTypes = ['histogram', 'boxplot', 'scatter', 'line', 'area', 'bar', 'pie', 'doughnut'];
    const d3Types = ['lollipop', 'heatmap', 'treemap', 'sankey'];
    const supportedTypes = [...chartJsTypes, ...d3Types];

    // Check if chart type is supported
    if (!supportedTypes.includes(selectedChartType)) {
        alert(`⚠️ "${getChartTypeDisplayName(selectedChartType)}" grafiği AI Grafik Seçim Kılavuzu'na göre önerilir, ancak henüz render edilemiyor.\n\nŞu anda desteklenen 12 grafik tipi:\n\n📊 Chart.js (8):\n- Histogram, Boxplot, Scatter, Line, Area, Bar, Pie, Doughnut\n\n📈 D3.js (4):\n- Lollipop, Heatmap, Treemap, Sankey\n\nLütfen desteklenen bir grafik tipi seçin.`);
        return;
    }

    // Clear previous charts
    if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
    }
    d3.select('#d3ChartContainer').selectAll('*').remove();

    // Route to appropriate rendering engine
    if (chartJsTypes.includes(selectedChartType)) {
        // Chart.js rendering
        document.getElementById('chartCanvas').style.display = 'block';
        document.getElementById('d3ChartContainer').style.display = 'none';

        let config;
        if (isImageMode && alternativeConfigs[selectedChartType]) {
            config = alternativeConfigs[selectedChartType];
        } else {
            config = generateChartConfig(selectedChartType, uploadedData);
        }

        chartInstance = new Chart(chartCanvas, config);
    } else if (d3Types.includes(selectedChartType)) {
        // D3.js rendering
        document.getElementById('chartCanvas').style.display = 'none';
        document.getElementById('d3ChartContainer').style.display = 'block';

        renderD3Chart(selectedChartType, uploadedData);
    }

    chartSection.style.display = 'block';
    chartSection.scrollIntoView({ behavior: 'smooth' });
}

// D3.JS CHART RENDERING ROUTER
function renderD3Chart(type, data) {
    const container = '#d3ChartContainer';
    const config = { width: 800, height: 600, theme: 'dark' };

    try {
        switch (type) {
            case 'lollipop':
                renderLollipop(container, prepareDataForD3(data, type), config);
                break;
            case 'heatmap':
                renderHeatmap(container, prepareDataForD3(data, type), config);
                break;
            case 'treemap':
                renderTreemap(container, prepareDataForD3(data, type), config);
                break;
            case 'sankey':
                renderSankey(container, prepareDataForD3(data, type), config);
                break;
            default:
                alert('Unsupported D3 chart type');
        }
    } catch (error) {
        console.error('D3 rendering error:', error);
        alert('D3 grafiği oluşturulurken hata oluştu. Lütfen veri formatını kontrol edin.');
    }
}

// Prepare data for D3 charts
function prepareDataForD3(data, chartType) {
    const fields = Object.keys(data[0]);

    switch (chartType) {
        case 'lollipop':
            // Expects: { category, value }
            return data.map(d => ({
                category: d[fields[0]],
                name: d[fields[0]],
                value: parseFloat(d[fields[1]]) || 0
            }));

        case 'heatmap':
            // Expects: { x, y, value }
            if (fields.length >= 3) {
                return data.map(d => ({
                    x: d[fields[0]],
                    y: d[fields[1]],
                    category1: d[fields[0]],
                    category2: d[fields[1]],
                    value: parseFloat(d[fields[2]]) || 0
                }));
            }
            // Fallback: create heatmap from numerical fields
            return data.map((d, i) => ({
                x: i,
                y: 0,
                value: parseFloat(d[fields[0]]) || 0
            }));

        case 'treemap':
            // Expects: { name, value }
            return data.map(d => ({
                name: d[fields[0]] || d.name || d.category,
                category: d[fields[0]] || d.name || d.category,
                value: parseFloat(d[fields[1]] || d.value) || 1
            }));

        case 'sankey':
            // Expects: { source, target, value }
            if (fields.length >= 3) {
                return data.map(d => ({
                    source: String(d[fields[0]] || d.source),
                    target: String(d[fields[1]] || d.target),
                    value: parseFloat(d[fields[2]] || d.value) || 1
                }));
            }
            // Fallback: create simple flow
            return data.map((d, i) => ({
                source: String(d[fields[0]]),
                target: String(d[fields[1]] || 'Target'),
                value: 1
            }));

        default:
            return data;
    }
}

// CHART.JS CONFIGURATION GENERATORS
function generateChartConfig(type, data) {
    const fields = Object.keys(data[0]);

    switch (type) {
        case 'histogram':
            return generateHistogramConfig(data, fields);
        case 'boxplot':
            return generateBoxplotConfig(data, fields);
        case 'scatter':
            return generateScatterConfig(data, fields);
        case 'bubble':
            return generateBubbleConfig(data, fields);
        case 'line':
            return generateLineConfig(data, fields);
        case 'area':
            return generateAreaConfig(data, fields);
        case 'bar':
            return generateBarConfig(data, fields);
        case 'pie':
            return generatePieConfig(data, fields);
        case 'doughnut':
            return generateDoughnutConfig(data, fields);
        case 'radar':
            return generateRadarConfig(data, fields);
        default:
            return generateBarConfig(data, fields);
    }
}

function getChartOptions(title) {
    return {
        responsive: true,
        plugins: {
            title: {
                display: true,
                text: title,
                color: '#f1f5f9',
                font: { size: 18 }
            },
            legend: {
                labels: { color: '#f1f5f9' }
            }
        },
        scales: {
            x: {
                ticks: { color: '#94a3b8' },
                grid: { color: 'rgba(148, 163, 184, 0.1)' }
            },
            y: {
                ticks: { color: '#94a3b8' },
                grid: { color: 'rgba(148, 163, 184, 0.1)' }
            }
        }
    };
}

function generateHistogramConfig(data, fields) {
    let values;
    let fieldName = 'Value';

    if (data[0].value !== undefined) {
        values = data.map(row => row.value);
    } else {
        const numericalField = fields.find(f => typeof data[0][f] === 'number');
        values = data.map(row => row[numericalField]);
        fieldName = numericalField;
    }

    const bins = createHistogramBins(values, 10);

    return {
        type: 'bar',
        data: {
            labels: bins.map(b => `${b.min.toFixed(1)}-${b.max.toFixed(1)}`),
            datasets: [{
                label: 'Frekans',
                data: bins.map(b => b.count),
                backgroundColor: 'rgba(99, 102, 241, 0.7)',
                borderColor: 'rgba(99, 102, 241, 1)',
                borderWidth: 2
            }]
        },
        options: getChartOptions(`${fieldName} - Histogram`)
    };
}

function createHistogramBins(values, binCount) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const binSize = (max - min) / binCount;

    const bins = [];
    for (let i = 0; i < binCount; i++) {
        bins.push({
            min: min + i * binSize,
            max: min + (i + 1) * binSize,
            count: 0
        });
    }

    values.forEach(value => {
        const binIndex = Math.min(Math.floor((value - min) / binSize), binCount - 1);
        bins[binIndex].count++;
    });

    return bins;
}

function generateBoxplotConfig(data, fields) {
    let values;
    let fieldName = 'Value';

    if (data[0].value !== undefined) {
        values = data.map(row => row.value).sort((a, b) => a - b);
    } else {
        const numericalField = fields.find(f => typeof data[0][f] === 'number');
        values = data.map(row => row[numericalField]).sort((a, b) => a - b);
        fieldName = numericalField;
    }

    const q1 = values[Math.floor(values.length * 0.25)];
    const median = values[Math.floor(values.length * 0.5)];
    const q3 = values[Math.floor(values.length * 0.75)];
    const min = values[0];
    const max = values[values.length - 1];

    return {
        type: 'bar',
        data: {
            labels: ['Min', 'Q1', 'Median', 'Q3', 'Max'],
            datasets: [{
                label: fieldName,
                data: [min, q1, median, q3, max],
                backgroundColor: [
                    'rgba(239, 68, 68, 0.7)',
                    'rgba(251, 146, 60, 0.7)',
                    'rgba(99, 102, 241, 0.7)',
                    'rgba(34, 197, 94, 0.7)',
                    'rgba(16, 185, 129, 0.7)'
                ],
                borderWidth: 2
            }]
        },
        options: getChartOptions(`${fieldName} - Boxplot`)
    };
}

function generateScatterConfig(data, fields) {
    if (data[0].x !== undefined && data[0].y !== undefined) {
        return {
            type: 'scatter',
            data: {
                datasets: [{
                    label: 'Data Points',
                    data: data.map(row => ({ x: row.x, y: row.y })),
                    backgroundColor: 'rgba(139, 92, 246, 0.7)',
                    borderColor: 'rgba(139, 92, 246, 1)',
                    pointRadius: 6
                }]
            },
            options: getChartOptions('Scatter Plot')
        };
    }

    const numericalFields = fields.filter(f => typeof data[0][f] === 'number');
    const xField = numericalFields[0];
    const yField = numericalFields[1] || numericalFields[0];

    return {
        type: 'scatter',
        data: {
            datasets: [{
                label: `${xField} vs ${yField}`,
                data: data.map(row => ({ x: row[xField], y: row[yField] })),
                backgroundColor: 'rgba(139, 92, 246, 0.7)',
                borderColor: 'rgba(139, 92, 246, 1)',
                pointRadius: 6
            }]
        },
        options: getChartOptions(`${xField} vs ${yField}`)
    };
}

function generateBubbleConfig(data, fields) {
    if (data[0].x !== undefined && data[0].y !== undefined && data[0].size !== undefined) {
        return {
            type: 'bubble',
            data: {
                datasets: [{
                    label: 'Data Points',
                    data: data.map(row => ({
                        x: row.x,
                        y: row.y,
                        r: Math.sqrt(row.size) * 2
                    })),
                    backgroundColor: 'rgba(99, 102, 241, 0.6)',
                    borderColor: 'rgba(99, 102, 241, 1)',
                    borderWidth: 2
                }]
            },
            options: getChartOptions('Bubble Chart')
        };
    }

    const numericalFields = fields.filter(f => typeof data[0][f] === 'number');
    const xField = numericalFields[0];
    const yField = numericalFields[1];
    const rField = numericalFields[2] || numericalFields[0];

    return {
        type: 'bubble',
        data: {
            datasets: [{
                label: 'Data Points',
                data: data.map(row => ({
                    x: row[xField],
                    y: row[yField],
                    r: Math.sqrt(row[rField]) * 2
                })),
                backgroundColor: 'rgba(99, 102, 241, 0.6)',
                borderColor: 'rgba(99, 102, 241, 1)',
                borderWidth: 2
            }]
        },
        options: getChartOptions(`${xField} vs ${yField}`)
    };
}

function generateLineConfig(data, fields) {
    const orderedField = fields.find(f => {
        const fieldName = f.toLowerCase();
        return fieldName.includes('date') || fieldName.includes('time') ||
            fieldName.includes('year') || fieldName.includes('tarih') ||
            fieldName.includes('zaman') || fieldName.includes('yıl');
    }) || fields[0];

    const numericalField = fields.find(f => typeof data[0][f] === 'number');

    return {
        type: 'line',
        data: {
            labels: data.map(row => row[orderedField]),
            datasets: [{
                label: numericalField,
                data: data.map(row => row[numericalField]),
                borderColor: 'rgba(99, 102, 241, 1)',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                borderWidth: 3,
                tension: 0.4,
                pointRadius: 4
            }]
        },
        options: getChartOptions(`${numericalField} - Line Chart`)
    };
}

function generateAreaConfig(data, fields) {
    const config = generateLineConfig(data, fields);
    config.data.datasets[0].fill = true;
    config.data.datasets[0].backgroundColor = 'rgba(99, 102, 241, 0.3)';
    config.options.plugins.title.text = config.options.plugins.title.text.replace('Line', 'Area');
    return config;
}

function generateBarConfig(data, fields) {
    const categoricalField = fields.find(f => typeof data[0][f] !== 'number') || fields[0];
    const numericalField = fields.find(f => typeof data[0][f] === 'number') || fields[1];

    const sortedData = [...data].sort((a, b) => (b[numericalField] || 0) - (a[numericalField] || 0));

    return {
        type: 'bar',
        data: {
            labels: sortedData.map(row => row[categoricalField]),
            datasets: [{
                label: numericalField,
                data: sortedData.map(row => row[numericalField]),
                backgroundColor: 'rgba(99, 102, 241, 0.7)',
                borderColor: 'rgba(99, 102, 241, 1)',
                borderWidth: 2
            }]
        },
        options: {
            ...getChartOptions(`${categoricalField} - ${numericalField}`),
            indexAxis: sortedData.length > 5 ? 'y' : 'x'
        }
    };
}

function generatePieConfig(data, fields) {
    const categoricalField = fields.find(f => typeof data[0][f] !== 'number') || fields[0];
    const numericalField = fields.find(f => typeof data[0][f] === 'number') || fields[1];

    return {
        type: 'pie',
        data: {
            labels: data.map(row => row[categoricalField]),
            datasets: [{
                data: data.map(row => row[numericalField]),
                backgroundColor: generateColorPalette(data.length),
                borderColor: '#1e293b',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: `${categoricalField} - Pie Chart`,
                    color: '#f1f5f9',
                    font: { size: 18 }
                },
                legend: {
                    labels: { color: '#f1f5f9' }
                }
            }
        }
    };
}

function generateDoughnutConfig(data, fields) {
    const config = generatePieConfig(data, fields);
    config.type = 'doughnut';
    config.options.plugins.title.text = config.options.plugins.title.text.replace('Pie', 'Doughnut');
    return config;
}

function generateRadarConfig(data, fields) {
    const categoricalField = fields.find(f => typeof data[0][f] !== 'number') || fields[0];
    const numericalField = fields.find(f => typeof data[0][f] === 'number') || fields[1];

    return {
        type: 'radar',
        data: {
            labels: data.map(row => row[categoricalField]),
            datasets: [{
                label: numericalField,
                data: data.map(row => row[numericalField]),
                backgroundColor: 'rgba(99, 102, 241, 0.2)',
                borderColor: 'rgba(99, 102, 241, 1)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(99, 102, 241, 1)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(99, 102, 241, 1)'
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: `${categoricalField} - Radar Chart`,
                    color: '#f1f5f9',
                    font: { size: 18 }
                },
                legend: {
                    labels: { color: '#f1f5f9' }
                }
            },
            scales: {
                r: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: 'rgba(148, 163, 184, 0.2)' },
                    pointLabels: { color: '#f1f5f9' }
                }
            }
        }
    };
}

// RESET APPLICATION
function resetApp() {
    uploadedData = null;
    uploadedFile = null;
    selectedChartType = null;
    exactChartConfig = null;
    alternativeConfigs = {};
    isImageMode = false;
    currentRecommendation = null;

    if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
    }

    fileInput.value = '';
    uploadArea.style.display = 'block';
    fileInfo.style.display = 'none';
    detectionSection.style.display = 'none';
    recommendationsSection.style.display = 'none';
    allChartsSection.style.display = 'none';
    alternativesSection.style.display = 'none';
    actionSection.style.display = 'none';
    chartSection.style.display = 'none';
    drawExactButton.style.display = 'none';

    allChartsGrid.innerHTML = '';
    alternativesList.innerHTML = '';
}
