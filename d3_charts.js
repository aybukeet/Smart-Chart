// ============================================================================
// D3.JS CHART IMPLEMENTATIONS FOR SMART CHART ASSISTANT
// Supporting 20+ additional chart types beyond Chart.js native types
// ============================================================================

// Global D3 configuration
const D3_CONFIG = {
    width: 800,
    height: 600,
    margin: { top: 40, right: 40, bottom: 60, left: 60 },
    colors: {
        primary: '#6366f1',
        secondary: '#8b5cf6',
        success: '#10b981',
        warning: '#f59e0b',
        danger: '#ef4444',
        text: '#f1f5f9',
        textSecondary: '#94a3b8',
        background: '#1e293b',
        surface: '#334155'
    },
    colorSchemes: {
        categorical: ['#6366f1', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#3b82f6', '#22c55e'],
        sequential: d3.interpolateBlues,
        diverging: d3.interpolateRdYlBu
    }
};

// ============================================================================
// I. DISTRIBUTION CHARTS
// ============================================================================

function renderDensityPlot(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Extract numerical values
    const values = data.map(d => typeof d === 'object' ? Object.values(d)[0] : d).filter(v => !isNaN(v));

    // Create scales
    const x = d3.scaleLinear()
        .domain(d3.extent(values))
        .range([0, width - margin.left - margin.right]);

    // Kernel density estimation
    const density = kernelDensityEstimator(kernelEpanechnikov(7), x.ticks(40))(values);

    const y = d3.scaleLinear()
        .domain([0, d3.max(density, d => d[1])])
        .range([height - margin.top - margin.bottom, 0]);

    // Draw density curve
    const area = d3.area()
        .curve(d3.curveBasis)
        .x(d => x(d[0]))
        .y0(height - margin.top - margin.bottom)
        .y1(d => y(d[1]));

    g.append('path')
        .datum(density)
        .attr('fill', D3_CONFIG.colors.primary)
        .attr('fill-opacity', 0.3)
        .attr('stroke', D3_CONFIG.colors.primary)
        .attr('stroke-width', 2)
        .attr('d', area);

    // Add axes
    addAxis(g, x, y, width, height, margin, 'Density Plot');

    return svg.node();
}

function renderViolinPlot(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Group data by category
    const grouped = d3.group(data, d => d.category || d.group || 'Group');
    const categories = Array.from(grouped.keys());

    const x = d3.scaleBand()
        .domain(categories)
        .range([0, width - margin.left - margin.right])
        .padding(0.2);

    const allValues = data.map(d => d.value).filter(v => !isNaN(v));
    const y = d3.scaleLinear()
        .domain(d3.extent(allValues))
        .range([height - margin.top - margin.bottom, 0]);

    // Draw violins for each category
    categories.forEach(cat => {
        const values = Array.from(grouped.get(cat)).map(d => d.value);
        const density = kernelDensityEstimator(kernelEpanechnikov(7), y.ticks(40))(values);

        const xNum = d3.scaleLinear()
            .domain([0, d3.max(density, d => d[1])])
            .range([0, x.bandwidth() / 2]);

        const area = d3.area()
            .curve(d3.curveBasis)
            .y(d => y(d[0]))
            .x0(d => x(cat) + x.bandwidth() / 2 - xNum(d[1]))
            .x1(d => x(cat) + x.bandwidth() / 2 + xNum(d[1]));

        g.append('path')
            .datum(density)
            .attr('fill', D3_CONFIG.colors.primary)
            .attr('fill-opacity', 0.5)
            .attr('stroke', D3_CONFIG.colors.primary)
            .attr('stroke-width', 1)
            .attr('d', area);
    });

    addAxis(g, x, y, width, height, margin, 'Violin Plot');

    return svg.node();
}

function renderRidgelinePlot(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);

    // Group data
    const grouped = d3.group(data, d => d.category || d.group);
    const categories = Array.from(grouped.keys());

    const overlap = 3;
    const y = d3.scalePoint()
        .domain(categories)
        .range([margin.top, height - margin.bottom])
        .padding(0.5);

    const allValues = data.map(d => d.value).filter(v => !isNaN(v));
    const x = d3.scaleLinear()
        .domain(d3.extent(allValues))
        .range([margin.left, width - margin.right]);

    const ridgeHeight = (height - margin.top - margin.bottom) / categories.length * overlap;

    categories.forEach(cat => {
        const values = Array.from(grouped.get(cat)).map(d => d.value);
        const density = kernelDensityEstimator(kernelEpanechnikov(7), x.ticks(40))(values);

        const yScale = d3.scaleLinear()
            .domain([0, d3.max(density, d => d[1])])
            .range([0, ridgeHeight]);

        const area = d3.area()
            .curve(d3.curveBasis)
            .x(d => x(d[0]))
            .y0(y(cat))
            .y1(d => y(cat) - yScale(d[1]));

        svg.append('path')
            .datum(density)
            .attr('fill', D3_CONFIG.colors.primary)
            .attr('fill-opacity', 0.7)
            .attr('stroke', D3_CONFIG.colors.text)
            .attr('stroke-width', 1)
            .attr('d', area);

        svg.append('text')
            .attr('x', margin.left - 10)
            .attr('y', y(cat))
            .attr('text-anchor', 'end')
            .attr('fill', D3_CONFIG.colors.text)
            .attr('font-size', '12px')
            .text(cat);
    });

    return svg.node();
}

// ============================================================================
// II. RELATIONSHIP CHARTS
// ============================================================================

function renderHeatmap(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Extract unique x and y values
    const xValues = [...new Set(data.map(d => d.x || d.category1))];
    const yValues = [...new Set(data.map(d => d.y || d.category2))];

    const x = d3.scaleBand()
        .domain(xValues)
        .range([0, width - margin.left - margin.right])
        .padding(0.05);

    const y = d3.scaleBand()
        .domain(yValues)
        .range([0, height - margin.top - margin.bottom])
        .padding(0.05);

    const colorScale = d3.scaleSequential(D3_CONFIG.colorSchemes.sequential)
        .domain([0, d3.max(data, d => d.value)]);

    // Draw cells
    g.selectAll('rect')
        .data(data)
        .enter()
        .append('rect')
        .attr('x', d => x(d.x || d.category1))
        .attr('y', d => y(d.y || d.category2))
        .attr('width', x.bandwidth())
        .attr('height', y.bandwidth())
        .attr('fill', d => colorScale(d.value))
        .attr('stroke', D3_CONFIG.colors.background)
        .attr('stroke-width', 1)
        .on('mouseover', function (event, d) {
            showTooltip(event, `${d.x || d.category1} × ${d.y || d.category2}: ${d.value}`);
        })
        .on('mouseout', hideTooltip);

    // Add axes
    g.append('g')
        .attr('transform', `translate(0,${height - margin.top - margin.bottom})`)
        .call(d3.axisBottom(x))
        .selectAll('text')
        .attr('fill', D3_CONFIG.colors.text)
        .attr('transform', 'rotate(-45)')
        .style('text-anchor', 'end');

    g.append('g')
        .call(d3.axisLeft(y))
        .selectAll('text')
        .attr('fill', D3_CONFIG.colors.text);

    addTitle(svg, 'Heatmap', width);

    return svg.node();
}

function renderCorrelogram(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Calculate correlation matrix
    const variables = Object.keys(data[0]).filter(k => typeof data[0][k] === 'number');
    const correlations = [];

    variables.forEach(var1 => {
        variables.forEach(var2 => {
            const corr = calculateCorrelation(data.map(d => d[var1]), data.map(d => d[var2]));
            correlations.push({ var1, var2, value: corr });
        });
    });

    const size = (Math.min(width, height) - margin.left - margin.right) / variables.length;

    const colorScale = d3.scaleSequential(D3_CONFIG.colorSchemes.diverging)
        .domain([-1, 1]);

    correlations.forEach(d => {
        const i = variables.indexOf(d.var1);
        const j = variables.indexOf(d.var2);

        g.append('rect')
            .attr('x', j * size)
            .attr('y', i * size)
            .attr('width', size)
            .attr('height', size)
            .attr('fill', colorScale(d.value))
            .attr('stroke', D3_CONFIG.colors.background)
            .on('mouseover', function (event) {
                showTooltip(event, `${d.var1} × ${d.var2}: ${d.value.toFixed(2)}`);
            })
            .on('mouseout', hideTooltip);

        if (Math.abs(d.value) > 0.5) {
            g.append('text')
                .attr('x', j * size + size / 2)
                .attr('y', i * size + size / 2)
                .attr('text-anchor', 'middle')
                .attr('dominant-baseline', 'middle')
                .attr('fill', Math.abs(d.value) > 0.7 ? 'white' : D3_CONFIG.colors.text)
                .attr('font-size', '10px')
                .text(d.value.toFixed(2));
        }
    });

    // Add variable labels
    variables.forEach((v, i) => {
        g.append('text')
            .attr('x', i * size + size / 2)
            .attr('y', -5)
            .attr('text-anchor', 'middle')
            .attr('fill', D3_CONFIG.colors.text)
            .attr('font-size', '11px')
            .text(v);

        g.append('text')
            .attr('x', -5)
            .attr('y', i * size + size / 2)
            .attr('text-anchor', 'end')
            .attr('dominant-baseline', 'middle')
            .attr('fill', D3_CONFIG.colors.text)
            .attr('font-size', '11px')
            .text(v);
    });

    addTitle(svg, 'Correlogram', width);

    return svg.node();
}

// ============================================================================
// III. EVOLUTION CHARTS
// ============================================================================

function renderStackedArea(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Group by time/category
    const keys = Object.keys(data[0]).filter(k => k !== 'date' && k !== 'time' && k !== 'category');
    const stack = d3.stack().keys(keys)(data);

    const x = d3.scaleLinear()
        .domain([0, data.length - 1])
        .range([0, width - margin.left - margin.right]);

    const y = d3.scaleLinear()
        .domain([0, d3.max(stack, layer => d3.max(layer, d => d[1]))])
        .range([height - margin.top - margin.bottom, 0]);

    const color = d3.scaleOrdinal()
        .domain(keys)
        .range(D3_CONFIG.colorSchemes.categorical);

    const area = d3.area()
        .x((d, i) => x(i))
        .y0(d => y(d[0]))
        .y1(d => y(d[1]))
        .curve(d3.curveMonotoneX);

    g.selectAll('path')
        .data(stack)
        .enter()
        .append('path')
        .attr('fill', d => color(d.key))
        .attr('d', area)
        .attr('opacity', 0.8)
        .on('mouseover', function (event, d) {
            d3.select(this).attr('opacity', 1);
            showTooltip(event, d.key);
        })
        .on('mouseout', function () {
            d3.select(this).attr('opacity', 0.8);
            hideTooltip();
        });

    addAxis(g, x, y, width, height, margin, 'Stacked Area Chart');
    addLegend(svg, keys, color, width, margin);

    return svg.node();
}

function renderStreamgraph(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const keys = Object.keys(data[0]).filter(k => k !== 'date' && k !== 'time');
    const stack = d3.stack()
        .keys(keys)
        .offset(d3.stackOffsetWiggle)
        .order(d3.stackOrderInsideOut)(data);

    const x = d3.scaleLinear()
        .domain([0, data.length - 1])
        .range([0, width - margin.left - margin.right]);

    const y = d3.scaleLinear()
        .domain([
            d3.min(stack, layer => d3.min(layer, d => d[0])),
            d3.max(stack, layer => d3.max(layer, d => d[1]))
        ])
        .range([height - margin.top - margin.bottom, 0]);

    const color = d3.scaleOrdinal()
        .domain(keys)
        .range(D3_CONFIG.colorSchemes.categorical);

    const area = d3.area()
        .x((d, i) => x(i))
        .y0(d => y(d[0]))
        .y1(d => y(d[1]))
        .curve(d3.curveCardinal);

    g.selectAll('path')
        .data(stack)
        .enter()
        .append('path')
        .attr('fill', d => color(d.key))
        .attr('d', area);

    addTitle(svg, 'Streamgraph', width);
    addLegend(svg, keys, color, width, margin);

    return svg.node();
}

// ============================================================================
// IV. RANKING & PROPORTION CHARTS
// ============================================================================

function renderLollipop(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Sort data
    const sortedData = data.sort((a, b) => b.value - a.value);

    const y = d3.scaleBand()
        .domain(sortedData.map(d => d.category || d.name))
        .range([0, height - margin.top - margin.bottom])
        .padding(0.2);

    const x = d3.scaleLinear()
        .domain([0, d3.max(sortedData, d => d.value)])
        .range([0, width - margin.left - margin.right]);

    // Draw lines
    g.selectAll('line')
        .data(sortedData)
        .enter()
        .append('line')
        .attr('x1', 0)
        .attr('x2', d => x(d.value))
        .attr('y1', d => y(d.category || d.name) + y.bandwidth() / 2)
        .attr('y2', d => y(d.category || d.name) + y.bandwidth() / 2)
        .attr('stroke', D3_CONFIG.colors.primary)
        .attr('stroke-width', 2);

    // Draw circles
    g.selectAll('circle')
        .data(sortedData)
        .enter()
        .append('circle')
        .attr('cx', d => x(d.value))
        .attr('cy', d => y(d.category || d.name) + y.bandwidth() / 2)
        .attr('r', 6)
        .attr('fill', D3_CONFIG.colors.primary)
        .on('mouseover', function (event, d) {
            d3.select(this).attr('r', 8);
            showTooltip(event, `${d.category || d.name}: ${d.value}`);
        })
        .on('mouseout', function () {
            d3.select(this).attr('r', 6);
            hideTooltip();
        });

    // Add axes
    g.append('g')
        .call(d3.axisLeft(y))
        .selectAll('text')
        .attr('fill', D3_CONFIG.colors.text);

    g.append('g')
        .attr('transform', `translate(0,${height - margin.top - margin.bottom})`)
        .call(d3.axisBottom(x))
        .selectAll('text')
        .attr('fill', D3_CONFIG.colors.text);

    addTitle(svg, 'Lollipop Chart', width);

    return svg.node();
}

function renderWordcloud(container, data, config = {}) {
    clearContainer(container);

    const { width, height } = getChartDimensions(config);
    const svg = createSVG(container, width, height);

    // Prepare word data
    const words = data.map(d => ({
        text: d.word || d.text || d.category,
        size: d.frequency || d.value || d.count
    }));

    const maxSize = d3.max(words, d => d.size);
    const sizeScale = d3.scaleLinear()
        .domain([0, maxSize])
        .range([12, 80]);

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    // Simple word cloud layout (not using d3-cloud library)
    const centerX = width / 2;
    const centerY = height / 2;

    words.forEach((word, i) => {
        const angle = (i / words.length) * 2 * Math.PI;
        const radius = 100 + (i % 3) * 80;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;

        svg.append('text')
            .attr('x', x)
            .attr('y', y)
            .attr('text-anchor', 'middle')
            .attr('font-size', sizeScale(word.size))
            .attr('fill', colorScale(i))
            .attr('font-weight', 'bold')
            .attr('opacity', 0.8)
            .text(word.text)
            .on('mouseover', function (event) {
                d3.select(this).attr('opacity', 1);
                showTooltip(event, `${word.text}: ${word.size}`);
            })
            .on('mouseout', function () {
                d3.select(this).attr('opacity', 0.8);
                hideTooltip();
            });
    });

    addTitle(svg, 'Word Cloud', width);

    return svg.node();
}

// ============================================================================
// V. HIERARCHICAL CHARTS
// ============================================================================

function renderTreemap(container, data, config = {}) {
    clearContainer(container);

    const { width, height } = getChartDimensions(config);
    const svg = createSVG(container, width, height);

    // Convert flat data to hierarchy
    const root = d3.hierarchy({ children: data })
        .sum(d => d.value)
        .sort((a, b) => b.value - a.value);

    d3.treemap()
        .size([width, height])
        .padding(2)(root);

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    const leaf = svg.selectAll('g')
        .data(root.leaves())
        .enter()
        .append('g')
        .attr('transform', d => `translate(${d.x0},${d.y0})`);

    leaf.append('rect')
        .attr('width', d => d.x1 - d.x0)
        .attr('height', d => d.y1 - d.y0)
        .attr('fill', (d, i) => colorScale(i))
        .attr('stroke', D3_CONFIG.colors.background)
        .attr('stroke-width', 2)
        .on('mouseover', function (event, d) {
            d3.select(this).attr('opacity', 0.8);
            showTooltip(event, `${d.data.name || d.data.category}: ${d.data.value}`);
        })
        .on('mouseout', function () {
            d3.select(this).attr('opacity', 1);
            hideTooltip();
        });

    leaf.append('text')
        .attr('x', 4)
        .attr('y', 16)
        .attr('fill', 'white')
        .attr('font-size', '12px')
        .attr('font-weight', 'bold')
        .text(d => d.data.name || d.data.category)
        .each(function (d) {
            const textWidth = this.getComputedTextLength();
            if (textWidth > (d.x1 - d.x0 - 8)) {
                d3.select(this).text(d => (d.data.name || d.data.category).substring(0, 10) + '...');
            }
        });

    addTitle(svg, 'Treemap', width);

    return svg.node();
}

function renderDendrogram(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Create hierarchy from data
    const root = d3.hierarchy(data[0] || { name: 'root', children: data });

    const treeLayout = d3.tree()
        .size([height - margin.top - margin.bottom, width - margin.left - margin.right]);

    treeLayout(root);

    // Draw links
    g.selectAll('path.link')
        .data(root.links())
        .enter()
        .append('path')
        .attr('class', 'link')
        .attr('d', d3.linkHorizontal()
            .x(d => d.y)
            .y(d => d.x))
        .attr('fill', 'none')
        .attr('stroke', D3_CONFIG.colors.primary)
        .attr('stroke-width', 2);

    // Draw nodes
    const node = g.selectAll('g.node')
        .data(root.descendants())
        .enter()
        .append('g')
        .attr('class', 'node')
        .attr('transform', d => `translate(${d.y},${d.x})`);

    node.append('circle')
        .attr('r', 5)
        .attr('fill', D3_CONFIG.colors.primary)
        .attr('stroke', D3_CONFIG.colors.text)
        .attr('stroke-width', 2);

    node.append('text')
        .attr('dx', 8)
        .attr('dy', 4)
        .attr('fill', D3_CONFIG.colors.text)
        .attr('font-size', '11px')
        .text(d => d.data.name || d.data.category || '');

    addTitle(svg, 'Dendrogram', width);

    return svg.node();
}

function renderCircularPacking(container, data, config = {}) {
    clearContainer(container);

    const { width, height } = getChartDimensions(config);
    const svg = createSVG(container, width, height);

    const root = d3.hierarchy({ children: data })
        .sum(d => d.value)
        .sort((a, b) => b.value - a.value);

    d3.pack()
        .size([width - 40, height - 40])
        .padding(3)(root);

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    const node = svg.selectAll('g')
        .data(root.leaves())
        .enter()
        .append('g')
        .attr('transform', d => `translate(${d.x + 20},${d.y + 20})`);

    node.append('circle')
        .attr('r', d => d.r)
        .attr('fill', (d, i) => colorScale(i))
        .attr('fill-opacity', 0.7)
        .attr('stroke', D3_CONFIG.colors.text)
        .attr('stroke-width', 2)
        .on('mouseover', function (event, d) {
            d3.select(this).attr('fill-opacity', 1);
            showTooltip(event, `${d.data.name || d.data.category}: ${d.data.value}`);
        })
        .on('mouseout', function () {
            d3.select(this).attr('fill-opacity', 0.7);
            hideTooltip();
        });

    node.append('text')
        .attr('text-anchor', 'middle')
        .attr('dy', '0.3em')
        .attr('fill', 'white')
        .attr('font-size', d => Math.min(d.r / 3, 14))
        .attr('font-weight', 'bold')
        .text(d => d.data.name || d.data.category);

    addTitle(svg, 'Circular Packing', width);

    return svg.node();
}

function renderSunburst(container, data, config = {}) {
    clearContainer(container);

    const { width, height } = getChartDimensions(config);
    const radius = Math.min(width, height) / 2;
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${width / 2},${height / 2})`);

    const root = d3.hierarchy(data[0] || { name: 'root', children: data })
        .sum(d => d.value);

    const partition = d3.partition()
        .size([2 * Math.PI, radius]);

    partition(root);

    const arc = d3.arc()
        .startAngle(d => d.x0)
        .endAngle(d => d.x1)
        .innerRadius(d => d.y0)
        .outerRadius(d => d.y1);

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    g.selectAll('path')
        .data(root.descendants())
        .enter()
        .append('path')
        .attr('d', arc)
        .attr('fill', (d, i) => colorScale(i))
        .attr('fill-opacity', 0.8)
        .attr('stroke', D3_CONFIG.colors.background)
        .attr('stroke-width', 2)
        .on('mouseover', function (event, d) {
            d3.select(this).attr('fill-opacity', 1);
            showTooltip(event, `${d.data.name || d.data.category}: ${d.value}`);
        })
        .on('mouseout', function () {
            d3.select(this).attr('fill-opacity', 0.8);
            hideTooltip();
        });

    addTitle(svg, 'Sunburst Diagram', width);

    return svg.node();
}

// ============================================================================
// VI. GEOSPATIAL CHARTS (Simplified - no actual map data)
// ============================================================================

function renderChoropleth(container, data, config = {}) {
    clearContainer(container);
    const svg = createSVG(container, 800, 600);
    addTitle(svg, 'Choropleth Map (Requires GeoJSON data)', 800);
    svg.append('text')
        .attr('x', 400)
        .attr('y', 300)
        .attr('text-anchor', 'middle')
        .attr('fill', D3_CONFIG.colors.textSecondary)
        .text('Geographic data visualization - requires GeoJSON');
    return svg.node();
}

function renderHexbinMap(container, data, config = {}) {
    clearContainer(container);
    const svg = createSVG(container, 800, 600);
    addTitle(svg, 'Hexbin Map (Requires GeoJSON data)', 800);
    svg.append('text')
        .attr('x', 400)
        .attr('y', 300)
        .attr('text-anchor', 'middle')
        .attr('fill', D3_CONFIG.colors.textSecondary)
        .text('Geographic hexbin visualization - requires coordinates');
    return svg.node();
}

function renderBubbleMap(container, data, config = {}) {
    clearContainer(container);
    const svg = createSVG(container, 800, 600);
    addTitle(svg, 'Bubble Map (Requires GeoJSON data)', 800);
    svg.append('text')
        .attr('x', 400)
        .attr('y', 300)
        .attr('text-anchor', 'middle')
        .attr('fill', D3_CONFIG.colors.textSecondary)
        .text('Geographic bubble visualization - requires coordinates');
    return svg.node();
}

// ============================================================================
// VII. FLOW & NETWORK CHARTS
// ============================================================================

function renderSankey(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);

    // Prepare Sankey data
    const nodes = [];
    const links = [];
    const nodeMap = new Map();

    data.forEach(d => {
        if (!nodeMap.has(d.source)) {
            nodeMap.set(d.source, nodes.length);
            nodes.push({ name: d.source });
        }
        if (!nodeMap.has(d.target)) {
            nodeMap.set(d.target, nodes.length);
            nodes.push({ name: d.target });
        }
        links.push({
            source: nodeMap.get(d.source),
            target: nodeMap.get(d.target),
            value: d.value
        });
    });

    const sankey = d3.sankey()
        .nodeWidth(15)
        .nodePadding(10)
        .extent([[margin.left, margin.top], [width - margin.right, height - margin.bottom]]);

    const { nodes: sankeyNodes, links: sankeyLinks } = sankey({
        nodes: nodes.map(d => Object.assign({}, d)),
        links: links.map(d => Object.assign({}, d))
    });

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    // Draw links
    svg.append('g')
        .selectAll('path')
        .data(sankeyLinks)
        .enter()
        .append('path')
        .attr('d', d3.sankeyLinkHorizontal())
        .attr('stroke', d => colorScale(d.source.name))
        .attr('stroke-width', d => Math.max(1, d.width))
        .attr('fill', 'none')
        .attr('opacity', 0.5);

    // Draw nodes
    svg.append('g')
        .selectAll('rect')
        .data(sankeyNodes)
        .enter()
        .append('rect')
        .attr('x', d => d.x0)
        .attr('y', d => d.y0)
        .attr('height', d => d.y1 - d.y0)
        .attr('width', d => d.x1 - d.x0)
        .attr('fill', d => colorScale(d.name))
        .attr('stroke', D3_CONFIG.colors.background);

    // Add labels
    svg.append('g')
        .selectAll('text')
        .data(sankeyNodes)
        .enter()
        .append('text')
        .attr('x', d => d.x0 < width / 2 ? d.x1 + 6 : d.x0 - 6)
        .attr('y', d => (d.y1 + d.y0) / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', d => d.x0 < width / 2 ? 'start' : 'end')
        .attr('fill', D3_CONFIG.colors.text)
        .attr('font-size', '11px')
        .text(d => d.name);

    addTitle(svg, 'Sankey Diagram', width);

    return svg.node();
}

function renderNetwork(container, data, config = {}) {
    clearContainer(container);

    const { width, height } = getChartDimensions(config);
    const svg = createSVG(container, width, height);

    // Prepare network data
    const nodes = [];
    const links = [];
    const nodeMap = new Map();

    data.forEach(d => {
        if (!nodeMap.has(d.source)) {
            nodeMap.set(d.source, { id: d.source, group: 1 });
            nodes.push(nodeMap.get(d.source));
        }
        if (!nodeMap.has(d.target)) {
            nodeMap.set(d.target, { id: d.target, group: 2 });
            nodes.push(nodeMap.get(d.target));
        }
        links.push({
            source: d.source,
            target: d.target,
            value: d.value || 1
        });
    });

    const simulation = d3.forceSimulation(nodes)
        .force('link', d3.forceLink(links).id(d => d.id))
        .force('charge', d3.forceManyBody().strength(-300))
        .force('center', d3.forceCenter(width / 2, height / 2));

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    // Draw links
    const link = svg.append('g')
        .selectAll('line')
        .data(links)
        .enter()
        .append('line')
        .attr('stroke', D3_CONFIG.colors.textSecondary)
        .attr('stroke-opacity', 0.6)
        .attr('stroke-width', d => Math.sqrt(d.value));

    // Draw nodes
    const node = svg.append('g')
        .selectAll('circle')
        .data(nodes)
        .enter()
        .append('circle')
        .attr('r', 8)
        .attr('fill', d => colorScale(d.group))
        .call(d3.drag()
            .on('start', dragstarted)
            .on('drag', dragged)
            .on('end', dragended));

    // Add labels
    const label = svg.append('g')
        .selectAll('text')
        .data(nodes)
        .enter()
        .append('text')
        .text(d => d.id)
        .attr('font-size', '10px')
        .attr('fill', D3_CONFIG.colors.text)
        .attr('dx', 12)
        .attr('dy', 4);

    simulation.on('tick', () => {
        link
            .attr('x1', d => d.source.x)
            .attr('y1', d => d.source.y)
            .attr('x2', d => d.target.x)
            .attr('y2', d => d.target.y);

        node
            .attr('cx', d => d.x)
            .attr('cy', d => d.y);

        label
            .attr('x', d => d.x)
            .attr('y', d => d.y);
    });

    function dragstarted(event) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
    }

    function dragged(event) {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
    }

    function dragended(event) {
        if (!event.active) simulation.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
    }

    addTitle(svg, 'Network Diagram', width);

    return svg.node();
}

function renderChord(container, data, config = {}) {
    clearContainer(container);

    const { width, height } = getChartDimensions(config);
    const outerRadius = Math.min(width, height) * 0.5 - 60;
    const innerRadius = outerRadius - 30;
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${width / 2},${height / 2})`);

    // Create matrix from data
    const names = [...new Set(data.flatMap(d => [d.source, d.target]))];
    const matrix = Array(names.length).fill(0).map(() => Array(names.length).fill(0));

    data.forEach(d => {
        const sourceIdx = names.indexOf(d.source);
        const targetIdx = names.indexOf(d.target);
        matrix[sourceIdx][targetIdx] = d.value || 1;
    });

    const chord = d3.chord()
        .padAngle(0.05)
        .sortSubgroups(d3.descending)(matrix);

    const arc = d3.arc()
        .innerRadius(innerRadius)
        .outerRadius(outerRadius);

    const ribbon = d3.ribbon()
        .radius(innerRadius);

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    // Draw groups
    const group = g.append('g')
        .selectAll('g')
        .data(chord.groups)
        .enter()
        .append('g');

    group.append('path')
        .attr('fill', d => colorScale(d.index))
        .attr('stroke', D3_CONFIG.colors.background)
        .attr('d', arc);

    group.append('text')
        .each(d => { d.angle = (d.startAngle + d.endAngle) / 2; })
        .attr('dy', '.35em')
        .attr('transform', d => `
            rotate(${(d.angle * 180 / Math.PI - 90)})
            translate(${outerRadius + 10})
            ${d.angle > Math.PI ? 'rotate(180)' : ''}
        `)
        .attr('text-anchor', d => d.angle > Math.PI ? 'end' : null)
        .attr('fill', D3_CONFIG.colors.text)
        .attr('font-size', '10px')
        .text(d => names[d.index]);

    // Draw ribbons
    g.append('g')
        .selectAll('path')
        .data(chord)
        .enter()
        .append('path')
        .attr('d', ribbon)
        .attr('fill', d => colorScale(d.target.index))
        .attr('opacity', 0.7);

    addTitle(svg, 'Chord Diagram', width);

    return svg.node();
}

function renderParallelCoordinates(container, data, config = {}) {
    clearContainer(container);

    const { width, height, margin } = getChartDimensions(config);
    const svg = createSVG(container, width, height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const dimensions = Object.keys(data[0]).filter(k => typeof data[0][k] === 'number');

    const y = {};
    dimensions.forEach(dim => {
        y[dim] = d3.scaleLinear()
            .domain(d3.extent(data, d => d[dim]))
            .range([height - margin.top - margin.bottom, 0]);
    });

    const x = d3.scalePoint()
        .domain(dimensions)
        .range([0, width - margin.left - margin.right]);

    const colorScale = d3.scaleOrdinal(D3_CONFIG.colorSchemes.categorical);

    // Draw lines
    g.append('g')
        .selectAll('path')
        .data(data)
        .enter()
        .append('path')
        .attr('d', d => d3.line()(dimensions.map(dim => [x(dim), y[dim](d[dim])])))
        .attr('fill', 'none')
        .attr('stroke', (d, i) => colorScale(i))
        .attr('opacity', 0.5)
        .attr('stroke-width', 2);

    // Draw axes
    g.selectAll('.dimension')
        .data(dimensions)
        .enter()
        .append('g')
        .attr('class', 'dimension')
        .attr('transform', d => `translate(${x(d)})`)
        .each(function (d) {
            d3.select(this).call(d3.axisLeft(y[d]));
        })
        .append('text')
        .attr('y', -9)
        .attr('text-anchor', 'middle')
        .attr('fill', D3_CONFIG.colors.text)
        .attr('font-size', '12px')
        .attr('font-weight', 'bold')
        .text(d => d);

    g.selectAll('.dimension')
        .selectAll('text')
        .attr('fill', D3_CONFIG.colors.text);

    g.selectAll('.dimension')
        .selectAll('line, path')
        .attr('stroke', D3_CONFIG.colors.textSecondary);

    addTitle(svg, 'Parallel Coordinates', width);

    return svg.node();
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function clearContainer(container) {
    d3.select(container).selectAll('*').remove();
}

function createSVG(container, width, height) {
    return d3.select(container)
        .append('svg')
        .attr('width', width)
        .attr('height', height)
        .attr('viewBox', `0 0 ${width} ${height}`)
        .style('background', D3_CONFIG.colors.background);
}

function getChartDimensions(config) {
    return {
        width: config.width || D3_CONFIG.width,
        height: config.height || D3_CONFIG.height,
        margin: config.margin || D3_CONFIG.margin
    };
}

function addAxis(g, x, y, width, height, margin, title) {
    g.append('g')
        .attr('transform', `translate(0,${height - margin.top - margin.bottom})`)
        .call(d3.axisBottom(x))
        .selectAll('text')
        .attr('fill', D3_CONFIG.colors.text);

    g.append('g')
        .call(d3.axisLeft(y))
        .selectAll('text')
        .attr('fill', D3_CONFIG.colors.text);

    g.selectAll('.domain, .tick line')
        .attr('stroke', D3_CONFIG.colors.textSecondary);

    if (title) {
        g.append('text')
            .attr('x', (width - margin.left - margin.right) / 2)
            .attr('y', -margin.top / 2)
            .attr('text-anchor', 'middle')
            .attr('fill', D3_CONFIG.colors.text)
            .attr('font-size', '18px')
            .attr('font-weight', 'bold')
            .text(title);
    }
}

function addTitle(svg, title, width) {
    svg.append('text')
        .attr('x', width / 2)
        .attr('y', 25)
        .attr('text-anchor', 'middle')
        .attr('fill', D3_CONFIG.colors.text)
        .attr('font-size', '20px')
        .attr('font-weight', 'bold')
        .text(title);
}

function addLegend(svg, keys, colorScale, width, margin) {
    const legend = svg.append('g')
        .attr('transform', `translate(${width - margin.right - 120}, ${margin.top})`);

    keys.forEach((key, i) => {
        const legendRow = legend.append('g')
            .attr('transform', `translate(0, ${i * 20})`);

        legendRow.append('rect')
            .attr('width', 15)
            .attr('height', 15)
            .attr('fill', colorScale(key));

        legendRow.append('text')
            .attr('x', 20)
            .attr('y', 12)
            .attr('fill', D3_CONFIG.colors.text)
            .attr('font-size', '11px')
            .text(key);
    });
}

function showTooltip(event, text) {
    const tooltip = d3.select('body').append('div')
        .attr('class', 'd3-tooltip')
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 10) + 'px')
        .html(text);
}

function hideTooltip() {
    d3.selectAll('.d3-tooltip').remove();
}

// Kernel density estimation helpers
function kernelDensityEstimator(kernel, X) {
    return function (V) {
        return X.map(x => [x, d3.mean(V, v => kernel(x - v))]);
    };
}

function kernelEpanechnikov(k) {
    return function (v) {
        return Math.abs(v /= k) <= 1 ? 0.75 * (1 - v * v) / k : 0;
    };
}

function calculateCorrelation(x, y) {
    const n = x.length;
    const meanX = d3.mean(x);
    const meanY = d3.mean(y);
    const stdX = d3.deviation(x);
    const stdY = d3.deviation(y);

    let sum = 0;
    for (let i = 0; i < n; i++) {
        sum += (x[i] - meanX) * (y[i] - meanY);
    }

    return sum / (n * stdX * stdY);
}

// D3 Sankey layout (simplified version)
d3.sankey = function () {
    let nodeWidth = 24;
    let nodePadding = 8;
    let size = [1, 1];

    function sankey(graph) {
        computeNodeLinks(graph);
        computeNodeValues(graph);
        computeNodeBreadths(graph);
        computeNodeDepths(graph);
        computeLinkDepths(graph);
        return graph;
    }

    function computeNodeLinks(graph) {
        graph.nodes.forEach(node => {
            node.sourceLinks = [];
            node.targetLinks = [];
        });
        graph.links.forEach(link => {
            let source = link.source;
            let target = link.target;
            if (typeof source === 'number') source = link.source = graph.nodes[link.source];
            if (typeof target === 'number') target = link.target = graph.nodes[link.target];
            source.sourceLinks.push(link);
            target.targetLinks.push(link);
        });
    }

    function computeNodeValues(graph) {
        graph.nodes.forEach(node => {
            node.value = Math.max(
                d3.sum(node.sourceLinks, value),
                d3.sum(node.targetLinks, value)
            );
        });
    }

    function computeNodeBreadths(graph) {
        const columns = [];
        let x = 0;

        function assignBreadth(node) {
            node.x = x;
            node.dx = nodeWidth;
            node.sourceLinks.forEach(link => {
                if (columns[x + 1]) {
                    columns[x + 1].push(link.target);
                } else {
                    columns[x + 1] = [link.target];
                }
            });
        }

        graph.nodes.filter(node => !node.targetLinks.length).forEach(node => {
            columns[0] = columns[0] || [];
            columns[0].push(node);
        });

        while (columns[x]) {
            columns[x].forEach(assignBreadth);
            x++;
        }
    }

    function computeNodeDepths(graph) {
        const nodesByBreadth = d3.nest()
            .key(d => d.x)
            .entries(graph.nodes)
            .map(d => d.values);

        nodesByBreadth.forEach(nodes => {
            nodes.forEach((node, i) => {
                node.y = i;
                node.dy = node.value;
            });
        });
    }

    function computeLinkDepths(graph) {
        graph.nodes.forEach(node => {
            node.sourceLinks.sort(ascendingTargetDepth);
            node.targetLinks.sort(ascendingSourceDepth);
        });

        graph.nodes.forEach(node => {
            let sy = 0, ty = 0;
            node.sourceLinks.forEach(link => {
                link.sy = sy;
                sy += link.dy;
            });
            node.targetLinks.forEach(link => {
                link.ty = ty;
                ty += link.dy;
            });
        });

        function ascendingSourceDepth(a, b) {
            return a.source.y - b.source.y;
        }

        function ascendingTargetDepth(a, b) {
            return a.target.y - b.target.y;
        }
    }

    function value(link) {
        return link.value;
    }

    sankey.nodeWidth = function (_) {
        if (!arguments.length) return nodeWidth;
        nodeWidth = +_;
        return sankey;
    };

    sankey.nodePadding = function (_) {
        if (!arguments.length) return nodePadding;
        nodePadding = +_;
        return sankey;
    };

    sankey.extent = function (_) {
        if (!arguments.length) return [[0, 0], size];
        size = [_[1][0] - _[0][0], _[1][1] - _[0][1]];
        return sankey;
    };

    return sankey;
};

d3.sankeyLinkHorizontal = function () {
    return function (d) {
        const x0 = d.source.x1;
        const x1 = d.target.x0;
        const xi = d3.interpolateNumber(x0, x1);
        const x2 = xi(0.75);
        const x3 = xi(0.25);
        const y0 = d.y0;
        const y1 = d.y1;
        return `M${x0},${y0}C${x2},${y0} ${x3},${y1} ${x1},${y1}`;
    };
};

console.log('D3 Charts library loaded - 20+ chart types available');
