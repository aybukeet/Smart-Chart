# 🎨 Smart Chart AI – Akıllı Grafik Öneri & Yeniden Çizim Sistemi

Bu proje, yapay zekâ destekli bir **otomatik grafik tanıma ve öneri sistemi** sunar.  
Hem **CSV veri dosyalarını** hem de **grafik içeren görüntüleri** analiz ederek:

- 📌 Doğru grafik türünü otomatik seçer
- 📌 Alternatif grafik türleri önerir
- 📌 Yüklenen grafik görüntüsünü **birebir** Chart.js ile yeniden çizer
- 📌 CSV içeriğine göre doğru grafik ailesini belirler
- 📌 “AI Grafik Seçim Kılavuzu”na göre içsel karar motoru kullanır

Tamamen **frontend tabanlıdır** — backend gerekmez.

---

## 🚀 Özellikler

### 🖼️ 1. Görüntüden Grafik Türü Algılama (Image → Chart Type)

- Yapay zekâ, yüklenen görüntüyü analiz eder.
- Pie, Doughnut, Bar, Line, Scatter, Heatmap, Treemap, Radar… gibi grafik türlerini tanır.
- Yanlış sınıflandırmaları önlemek için özel görsel kurallar kullanır.
- “Create Exact Version” ile grafiğin birebir kopyasını üretir.

---

### 📊 2. CSV’den Otomatik Grafik Önerisi (CSV → Chart Recommendation)

- CSV dosyası yüklenince:
  - Sayısal kolonlar
  - Kategorik kolonlar
  - Zaman (ordered) kolonları
  - Coğrafi veri olup olmadığı  
    otomatik tespit edilir.
- **AI Grafik Seçim Kılavuzu’na göre** doğru grafik türleri önerir.

Örnek:

- 1 sayısal → Histogram, Density, Boxplot, Violin, Ridgeline
- 2 sayısal → Scatter, 2D Density, Hexbin
- Sayısal + kategorik → Barplot, Lollipop
- Coğrafi veri → Choropleth, Hexbin Map

---

### 🎯 3. Alternatif Grafik Türleri

Her grafik için ayrıca:

- “En doğru grafik”
- “Alternatif grafik ailesi”

sunulur.

### 🧠 4. Tamamen Frontend + Chart.js + PapaParse

- **Chart.js** → grafik oluşturma
- **PapaParse** → CSV okuma
- **Vanilla JavaScript** → iş mantığı
- Backend yok, kurulum gerektirmez.

---

## 🛠️ Kullanılan Teknolojiler

- Antigravity AI Agents
- Custom Rule Engine (From Data to Viz temelli)
- Chart.js
- PapaParse
- HTML / CSS / JS

---

## 📌 Projenin Amacı

Bu sistem, akademik ve pratik veri görselleştirme süreçlerinde:

- doğru grafik seçimini kolaylaştırmak,
- görsel tanıma ile grafik tipini otomatik tespit etmek,
- yüklenen görselen **tam kopyasını** oluşturmak,
- farklı grafik türleri için karar kurallarını sistematik şekilde uygulamak

hedefiyle geliştirilmiştir.
