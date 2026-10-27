/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Realtime Open-Meteo Satellite Weather & Spraying Safety Engine
   ========================================================================== */

let currentPlotWeather = null;

function initWeatherPage() {
  initLocalStorage();
  const activePlot = getActivePlot();
  let lat = 18.2360;
  let lng = 100.1895;
  let name = "แปลงนาม่อนหินแก้ว 1";

  if (activePlot && activePlot.points && activePlot.points.length > 0) {
    name = activePlot.name;
    let sLat = 0, sLng = 0;
    activePlot.points.forEach(p => { sLat += p[0]; sLng += p[1]; });
    lat = sLat / activePlot.points.length;
    lng = sLng / activePlot.points.length;
  }

  const subEl = document.getElementById('weatherSubLocation');
  if (subEl) {
    subEl.innerText = `พิกัดแปลง: ${name} (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E)`;
  }

  fetchLiveWeather(lat, lng, name);
}

function fetchLiveWeatherForCurrentPlot() {
  const activePlot = getActivePlot();
  let lat = 18.2360;
  let lng = 100.1895;
  let name = "แปลงนาของฉัน";

  if (activePlot && activePlot.points && activePlot.points.length > 0) {
    name = activePlot.name;
    let sLat = 0, sLng = 0;
    activePlot.points.forEach(p => { sLat += p[0]; sLng += p[1]; });
    lat = sLat / activePlot.points.length;
    lng = sLng / activePlot.points.length;
  }

  fetchLiveWeather(lat, lng, name);
}

async function fetchLiveWeather(lat, lng, locationLabel = "") {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=Asia%2FBangkok`;

    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP Status " + res.status);
    const data = await res.json();
    currentPlotWeather = data;

    updateWeatherUI(lat, lng, data, locationLabel);
    showToast(`อัปเดตสภาพอากาศสดสำเร็จ (${Math.round(data.current.temperature_2m)}°C)`);
  } catch (err) {
    console.error("Weather API fetch error:", err);
    showToast("ไม่สามารถเชื่อมต่อ Open-Meteo ได้ กำลังใช้ฐานข้อมูลพยากรณ์สำรอง", "warn");
  }
}

function updateWeatherUI(lat, lng, data, locationLabel) {
  if (!data || !data.current) return;

  const cur = data.current;
  const daily = data.daily || {};

  const temp = cur.temperature_2m;
  const humidity = cur.relative_humidity_2m;
  const wind = cur.wind_speed_10m;
  const precip = cur.precipitation;
  const wcode = cur.weather_code;
  const rainProb = (daily.precipitation_probability_max && daily.precipitation_probability_max[0] !== undefined)
    ? daily.precipitation_probability_max[0]
    : 0;

  const wInfo = wmoWeatherMap[wcode] || { title: "มีเมฆบางส่วน", icon: "⛅", safe: true };

  // 1. Update Mini-Widget (If present on page)
  const widgetTemp = document.getElementById('widgetTemp');
  const widgetDesc = document.getElementById('widgetDesc');
  const widgetRain = document.getElementById('widgetRain');
  const widgetWind = document.getElementById('widgetWind');
  const widgetHumid = document.getElementById('widgetHumid');

  if (widgetTemp) widgetTemp.innerText = `${Math.round(temp)}°C`;
  if (widgetDesc) widgetDesc.innerText = `${wInfo.icon} ${wInfo.title}`;
  if (widgetRain) widgetRain.innerText = `โอกาสฝน ${rainProb}%`;
  if (widgetWind) widgetWind.innerText = `ลม ${wind} กม./ชม.`;
  if (widgetHumid) widgetHumid.innerText = `ความชื้น ${humidity}%`;

  // 2. Agricultural Spraying Decision Engine
  let sprayStatus = 'SAFE'; // 'SAFE', 'CAUTION', 'UNSAFE'
  let sprayHeading = 'สภาพอากาศเหมาะสมต่อการพ่นปุ๋ยและสารเคมี';
  let windText = `ความเร็วลม ${wind} กม./ชม. (เกณฑ์ปลอดภัย < 15 กม./ชม.) ละอองไม่ปลิวฟุ้ง`;
  let rainText = `โอกาสฝน ${rainProb}% และไม่มีฝนตก ปุ๋ยและยาไม่ถูกชะล้าง`;
  let waterAdvisory = 'ระดับน้ำในแปลง: หากอยู่ในช่วงอายุ 20-45 วัน แนะนำคงการแกล้งข้าว (AWD) ปล่อยให้ดินแตกระแหงเพื่อกระตุ้นราก';

  if (precip > 0 || rainProb > 55 || !wInfo.safe) {
    sprayStatus = 'UNSAFE';
    sprayHeading = '⚠️ งดพ่นปุ๋ยทางใบและสารเคมีกำจัดศัตรูพืชเด็ดขาด!';
    rainText = `มีฝนตกสะสม ${precip} มม. (โอกาสฝน ${rainProb}%) สารเคมีและปุ๋ยจะถูกน้ำฝนชะล้างสูญเปล่า`;
  } else if (wind > 18) {
    sprayStatus = 'CAUTION';
    sprayHeading = 'ระวังลมแรง! ละอองปุ๋ย/ยาอาจปลิวฟุ้งกระจาย';
    windText = `ความเร็วลม ${wind} กม./ชม. เกินเกณฑ์มาตรฐาน 15 กม./ชม. ละอองยาจะปลิวไปแปลงข้างเคียง`;
  } else if (temp > 35) {
    sprayStatus = 'CAUTION';
    sprayHeading = 'อากาศร้อนจัด! ควรพ่นช่วงเช้าตรู่หรือแดดร่มลมตก';
  }

  // Update Mini-Badge
  const widgetBadgeTitle = document.getElementById('widgetSprayingTitle');
  const widgetBadgeText = document.getElementById('widgetSprayingText');
  if (widgetBadgeTitle && widgetBadgeText) {
    if (sprayStatus === 'SAFE') {
      widgetBadgeTitle.innerHTML = `<span class="text-emerald-700">✓ ปลอดภัยต่อการพ่นปุ๋ย/ยา</span>`;
      widgetBadgeText.innerText = `ลม ${wind} กม./ชม. ไม่มีฝนตก เหมาะสมต่อการดูดซึม`;
    } else if (sprayStatus === 'CAUTION') {
      widgetBadgeTitle.innerHTML = `<span class="text-amber-700">⚠️ ควรระมัดระวังก่อนพ่นยา</span>`;
      widgetBadgeText.innerText = windText;
    } else {
      widgetBadgeTitle.innerHTML = `<span class="text-rose-700">⛔ งดพ่นสารเคมีและปุ๋ย</span>`;
      widgetBadgeText.innerText = rainText;
    }
  }

  // 3. Update Full Weather Dashboard (weather.html)
  const fullTemp = document.getElementById('fullWeatherTemp');
  const fullCond = document.getElementById('fullWeatherCondition');
  const fullIcon = document.getElementById('fullWeatherIcon');
  const fullHumid = document.getElementById('fullWeatherHumid');
  const fullWind = document.getElementById('fullWeatherWind');
  const fullRainProb = document.getElementById('fullWeatherRainProb');
  const fullPrecip = document.getElementById('fullWeatherPrecip');
  const updatedText = document.getElementById('weatherLastUpdatedText');

  if (fullTemp) fullTemp.innerText = `${Math.round(temp)}°C`;
  if (fullCond) fullCond.innerText = `${wInfo.title} • ลม ${wind} กม./ชม.`;
  if (fullIcon) fullIcon.innerText = wInfo.icon;
  if (fullHumid) fullHumid.innerText = `${humidity}%`;
  if (fullWind) fullWind.innerText = `${wind} กม./ชม.`;
  if (fullRainProb) fullRainProb.innerText = `${rainProb}%`;
  if (fullPrecip) fullPrecip.innerText = `${precip.toFixed(1)} มม.`;
  if (updatedText) updatedText.innerText = `อัปเดตล่าสุด: ${new Date().toLocaleTimeString('th-TH')}`;

  const sprayBanner = document.getElementById('sprayingDecisionBanner');
  const sprayReasonWind = document.getElementById('sprayingReasonWind');
  const sprayReasonRain = document.getElementById('sprayingReasonRain');
  const sprayAwdText = document.getElementById('sprayingAwdRecommendation');

  if (sprayBanner) {
    if (sprayStatus === 'SAFE') {
      sprayBanner.className = "p-4 rounded-xl border flex items-start space-x-3 bg-emerald-50 border-emerald-300 text-emerald-950";
      sprayBanner.innerHTML = `
        <span class="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0">✓</span>
        <div>
          <h4 class="font-bold text-sm text-emerald-900">${sprayHeading}</h4>
          <p class="text-xs text-emerald-800/80 mt-0.5">ช่วงเวลาแนะนำ: 06:00 - 09:00 น. หรือ 16:00 - 18:00 น. พืชเปิดปากใบรับสารอาหารได้สูงสุด</p>
        </div>
      `;
    } else if (sprayStatus === 'CAUTION') {
      sprayBanner.className = "p-4 rounded-xl border flex items-start space-x-3 bg-amber-50 border-amber-300 text-amber-950";
      sprayBanner.innerHTML = `
        <span class="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-sm shrink-0">!</span>
        <div>
          <h4 class="font-bold text-sm text-amber-950">${sprayHeading}</h4>
          <p class="text-xs text-amber-900/80 mt-0.5">${windText}</p>
        </div>
      `;
    } else {
      sprayBanner.className = "p-4 rounded-xl border flex items-start space-x-3 bg-rose-50 border-rose-300 text-rose-950";
      sprayBanner.innerHTML = `
        <span class="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-sm shrink-0">✕</span>
        <div>
          <h4 class="font-bold text-sm text-rose-950">${sprayHeading}</h4>
          <p class="text-xs text-rose-900/80 mt-0.5">${rainText}</p>
        </div>
      `;
    }
  }

  if (sprayReasonWind) sprayReasonWind.innerText = windText;
  if (sprayReasonRain) sprayReasonRain.innerText = rainText;
  if (sprayAwdText) sprayAwdText.innerText = waterAdvisory;

  // 4. Render 7-Day Forecast Cards
  const forecastContainer = document.getElementById('weather7DayContainer');
  if (forecastContainer && daily.weather_code) {
    const daysArr = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
    let cardsHtml = '';

    const count = Math.min(daily.weather_code.length, 7);
    for (let i = 0; i < count; i++) {
      const code = daily.weather_code[i];
      const maxT = Math.round(daily.temperature_2m_max[i]);
      const minT = Math.round(daily.temperature_2m_min[i]);
      const pProb = daily.precipitation_probability_max[i] || 0;
      const fInfo = wmoWeatherMap[code] || { icon: "⛅", title: "มีเมฆ" };

      const forecastDate = new Date();
      forecastDate.setDate(forecastDate.getDate() + i);
      const dayName = i === 0 ? "วันนี้" : daysArr[forecastDate.getDay()];
      const dateNum = `${forecastDate.getDate()} ${["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."][forecastDate.getMonth()]}`;

      cardsHtml += `
        <div class="agri-card p-3 ${i === 0 ? 'border-sky-400 bg-sky-50/50 ring-1 ring-sky-300' : 'bg-white'}">
          <span class="font-bold block text-slate-800">${dayName}</span>
          <span class="text-[10px] text-slate-400 block">${dateNum}</span>
          <div class="text-2xl my-1.5">${fInfo.icon}</div>
          <span class="font-bold text-slate-900 block">${maxT}° / <span class="text-slate-400 font-normal">${minT}°</span></span>
          <div class="mt-1.5 text-[10px] font-semibold flex items-center justify-center ${pProb > 40 ? 'text-sky-700 font-bold' : 'text-slate-500'}">
            <span>🌧️ ${pProb}%</span>
          </div>
        </div>
      `;
    }
    forecastContainer.innerHTML = cardsHtml;
  }

  if (typeof lucide !== 'undefined') lucide.createIcons();
}
