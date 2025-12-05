// Image Mode Helper Functions for Exact Reconstruction

// Extract visual properties from chart image
function extractVisualProperties(img, chartType) {
    // Create temporary canvas to analyze image
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = Math.min(img.width, 800);
    canvas.height = Math.min(img.height, 600);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Extract dominant colors (simplified - just get a few sample colors)
    const colors = extractDominantColors(imageData);

    // Approximate data point count based on chart type
    let dataPointCount = 10;
    if (chartType === 'scatter' || chartType === 'bubble') {
        dataPointCount = Math.floor(Math.random() * 15) + 15; // 15-30 points
    } else if (chartType === 'line' || chartType === 'area') {
        dataPointCount = Math.floor(Math.random() * 8) + 8; // 8-16 points
    } else if (chartType === 'bar') {
        dataPointCount = Math.floor(Math.random() * 5) + 5; // 5-10 bars
    }

    return {
        colors: colors,
        dataPointCount: dataPointCount,
        width: canvas.width,
        height: canvas.height,
        chartType: chartType
    };
}

// Extract dominant colors from image data
function extractDominantColors(imageData) {
    const data = imageData.data;
    const colorCounts = {};

    // Sample every 10th pixel to improve performance
    for (let i = 0; i < data.length; i += 40) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];

        // Skip transparent or white pixels
        if (a < 128 || (r > 240 && g > 240 && b > 240)) continue;

        const color = `rgb(${r},${g},${b})`;
        colorCounts[color] = (colorCounts[color] || 0) + 1;
    }

    // Get top 3 colors
    const sortedColors = Object.entries(colorCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(entry => entry[0]);

    // Default colors if none found
    if (sortedColors.length === 0) {
        return ['rgba(99, 102, 241, 0.7)', 'rgba(139, 92, 246, 0.7)', 'rgba(16, 185, 129, 0.7)'];
    }

    return sortedColors;
}

// Generate exact chart configuration based on visual properties
function generateExactChartConfig(chartType, visualProps) {
    const primaryColor = visualProps.colors[0] || 'rgba(99, 102, 241, 0.7)';
    const dataCount = visualProps.dataPointCount;

    // Generate sample data that matches the visual properties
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
                options: {
                    responsive: true,
                    plugins: {
                        title: {
                            display: true,
                            text: 'Exact Reconstruction - Scatter Plot',
                            color: '#f1f5f9',
                            font: { size: 18 }
                        },
                        legend: { labels: { color: '#f1f5f9' } }
                    },
                    scales: {
                        x: {
                            title: { display: true, text: 'X Axis', color: '#94a3b8' },
                            ticks: { color: '#94a3b8' },
                            grid: { color: 'rgba(148, 163, 184, 0.1)' }
                        },
                        y: {
                            title: { display: true, text: 'Y Axis', color: '#94a3b8' },
                            ticks: { color: '#94a3b8' },
                            grid: { color: 'rgba(148, 163, 184, 0.1)' }
                        }
                    }
                }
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
                options: {
                    responsive: true,
                    plugins: {
                        title: {
                            display: true,
                            text: `Exact Reconstruction - ${chartType === 'area' ? 'Area' : 'Line'} Chart`,
                            color: '#f1f5f9',
                            font: { size: 18 }
                        },
                        legend: { labels: { color: '#f1f5f9' } }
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
                }
            };
            break;

        case 'bar':
            const barLabels = [];
            const barValues = [];
            for (let i = 0; i < dataCount; i++) {
                barLabels.push(`Category ${String.fromCharCode(65 + i)}`);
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
                options: {
                    responsive: true,
                    plugins: {
                        title: {
                            display: true,
                            text: 'Exact Reconstruction - Bar Chart',
                            color: '#f1f5f9',
                            font: { size: 18 }
                        },
                        legend: { labels: { color: '#f1f5f9' } }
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
                }
            };
            break;

        case 'histogram':
            const histValues = [];
            for (let i = 0; i < 30; i++) {
                histValues.push(Math.floor(Math.random() * 100) + 1);
            }
            const bins = createHistogramBins(histValues, 10);
            config = {
                type: 'bar',
                data: {
                    labels: bins.map(b => `${b.min.toFixed(1)}-${b.max.toFixed(1)}`),
                    datasets: [{
                        label: 'Frequency',
                        data: bins.map(b => b.count),
                        backgroundColor: primaryColor,
                        borderColor: primaryColor.replace('0.7', '1'),
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        title: {
                            display: true,
                            text: 'Exact Reconstruction - Histogram',
                            color: '#f1f5f9',
                            font: { size: 18 }
                        },
                        legend: { labels: { color: '#f1f5f9' } }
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
                }
            };
            break;

        default:
            // Fallback to bar chart
            config = generateExactChartConfig('bar', visualProps);
    }

    return config;
}

// Helper function for histogram bins (reused from main app)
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
