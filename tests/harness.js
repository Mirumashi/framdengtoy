/**
 * E2E Test Harness & Browser Simulator for Smart Rice Thailand
 * Pure Node.js implementation: DOM, LocalStorage, Leaflet, Canvas & Event Stubs
 * Opaque-box requirement verification against ORIGINAL_REQUEST.md & PROJECT.md
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT_DIR = path.resolve(__dirname, '..', 'เวอร์ชันเก่า_HTML');

// ============================================================================
// 1. In-Memory Storage Simulator (LocalStorage & SessionStorage)
// ============================================================================
class StorageMock {
  constructor() {
    this.store = new Map();
  }
  getItem(key) {
    const val = this.store.get(String(key));
    return val !== undefined ? String(val) : null;
  }
  setItem(key, value) {
    this.store.set(String(key), String(value));
  }
  removeItem(key) {
    this.store.delete(String(key));
  }
  clear() {
    this.store.clear();
  }
  get length() {
    return this.store.size;
  }
  key(index) {
    const keys = Array.from(this.store.keys());
    return keys[index] || null;
  }
}

// ============================================================================
// 2. DOM Node, Element & Event Simulator
// ============================================================================
class DOMNode {
  constructor(nodeType = 1, nodeName = 'DIV') {
    this.nodeType = nodeType;
    this.nodeName = nodeName.toUpperCase();
    this.parentNode = null;
    this.childNodes = [];
  }
  get parentElement() {
    return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
  }
  get children() {
    return this.childNodes.filter(n => n.nodeType === 1);
  }
  get firstElementChild() {
    return this.children[0] || null;
  }
  get lastElementChild() {
    const ch = this.children;
    return ch[ch.length - 1] || null;
  }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  removeChild(child) {
    const idx = this.childNodes.indexOf(child);
    if (idx !== -1) {
      this.childNodes.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }
  replaceChild(newChild, oldChild) {
    const idx = this.childNodes.indexOf(oldChild);
    if (idx !== -1) {
      if (newChild.parentNode) newChild.parentNode.removeChild(newChild);
      newChild.parentNode = this;
      this.childNodes[idx] = newChild;
      oldChild.parentNode = null;
    }
    return oldChild;
  }
  remove() {
    if (this.parentNode && typeof this.parentNode.removeChild === 'function') {
      this.parentNode.removeChild(this);
    }
  }
}

class DOMElement extends DOMNode {
  constructor(tagName) {
    super(1, tagName);
    this.tagName = tagName.toUpperCase();
    this.id = '';
    this.attributes = new Map();
    this.eventListeners = new Map();
    this.style = {};
    this._value = '';
    this._checked = false;
    this._innerHTML = '';
    this._textContent = '';
  }

  get className() {
    return this.getAttribute('class') || '';
  }
  set className(val) {
    this.setAttribute('class', String(val));
  }

  get classList() {
    const self = this;
    return {
      _getClasses: () => {
        const cls = self.getAttribute('class') || '';
        return cls.trim() ? cls.trim().split(/\s+/) : [];
      },
      contains: (cls) => self.classList._getClasses().includes(cls),
      add: (...classes) => {
        const current = new Set(self.classList._getClasses());
        classes.forEach(c => current.add(c));
        self.setAttribute('class', Array.from(current).join(' '));
      },
      remove: (...classes) => {
        const current = new Set(self.classList._getClasses());
        classes.forEach(c => current.delete(c));
        self.setAttribute('class', Array.from(current).join(' '));
      },
      toggle: (cls, force) => {
        const has = self.classList.contains(cls);
        const shouldAdd = force !== undefined ? Boolean(force) : !has;
        if (shouldAdd) self.classList.add(cls);
        else self.classList.remove(cls);
        return shouldAdd;
      }
    };
  }

  get value() {
    return this._value;
  }
  set value(val) {
    this._value = String(val);
  }

  get checked() {
    return Boolean(this._checked);
  }
  set checked(val) {
    this._checked = Boolean(val);
  }

  get textContent() {
    if (this.childNodes.length === 0) return this._textContent;
    return this.childNodes.map(n => n.textContent || '').join('');
  }
  set textContent(val) {
    this.childNodes = [];
    this._textContent = String(val);
    this._innerHTML = String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  get innerText() {
    return this.textContent;
  }
  set innerText(val) {
    this.textContent = val;
  }

  get innerHTML() {
    if (this._innerHTML) return this._innerHTML;
    return this.childNodes.map(c => c.innerHTML || c.textContent || '').join('');
  }
  set innerHTML(htmlStr) {
    this._innerHTML = String(htmlStr);
    this.childNodes = [];
    parseHTMLIntoElement(this, this._innerHTML);
  }

  setAttribute(name, value) {
    const k = name.toLowerCase();
    this.attributes.set(k, String(value));
    if (k === 'id') this.id = String(value);
    if (k === 'value') this._value = String(value);
  }
  getAttribute(name) {
    const k = name.toLowerCase();
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  hasAttribute(name) {
    return this.attributes.has(name.toLowerCase());
  }
  removeAttribute(name) {
    const k = name.toLowerCase();
    this.attributes.delete(k);
    if (k === 'id') this.id = '';
  }

  addEventListener(type, listener) {
    const t = type.toLowerCase();
    if (!this.eventListeners.has(t)) this.eventListeners.set(t, []);
    this.eventListeners.get(t).push(listener);
  }
  removeEventListener(type, listener) {
    const t = type.toLowerCase();
    if (!this.eventListeners.has(t)) return;
    const list = this.eventListeners.get(t).filter(l => l !== listener);
    this.eventListeners.set(t, list);
  }
  dispatchEvent(event) {
    const t = (event.type || '').toLowerCase();
    const listeners = this.eventListeners.get(t) || [];
    for (const l of listeners) {
      try {
        l.call(this, event);
      } catch (e) {
        console.error(`Error in event listener for ${t}:`, e);
      }
    }
    return !event.defaultPrevented;
  }
  click() {
    this.dispatchEvent({ type: 'click', target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });
  }

  querySelector(selector) {
    const results = this.querySelectorAll(selector);
    return results[0] || null;
  }

  querySelectorAll(selector) {
    return querySelectorAllNodes(this, selector);
  }
}

// Lightweight selector matcher (#id, .class, tag, [attr=val])
function querySelectorAllNodes(root, selector) {
  const matches = [];
  const parts = selector.trim().split(/\s+/);

  function walk(node) {
    if (node.nodeType === 1 && matchesSelector(node, parts[parts.length - 1])) {
      matches.push(node);
    }
    for (const child of node.childNodes) {
      if (child.nodeType === 1) walk(child);
    }
  }

  for (const child of root.childNodes) {
    if (child.nodeType === 1) walk(child);
  }
  return matches;
}

function matchesSelector(el, sel) {
  if (!sel || el.nodeType !== 1) return false;
  if (sel.startsWith('#')) return el.id === sel.substring(1);
  if (sel.startsWith('.')) return el.classList.contains(sel.substring(1));

  // Handle tag[attr=val] or tag[attr] e.g. meta[name="viewport"]
  const tagAttrMatch = sel.match(/^([a-zA-Z0-9\-]+)?\[([a-zA-Z0-9\-:_]+)(?:=["']?([^"']*)["']?)?\]$/);
  if (tagAttrMatch) {
    const [, tag, attrKey, attrVal] = tagAttrMatch;
    if (tag && el.tagName !== tag.toUpperCase()) return false;
    if (attrVal === undefined) return el.hasAttribute(attrKey);
    return el.getAttribute(attrKey) === attrVal;
  }

  if (sel.startsWith('[') && sel.endsWith(']')) {
    const inner = sel.slice(1, -1);
    const [k, v] = inner.split('=');
    if (!v) return el.hasAttribute(k);
    const cleanV = v.replace(/^["']|["']$/g, '');
    return el.getAttribute(k) === cleanV;
  }
  return el.tagName === sel.toUpperCase();
}

function parseHTMLIntoElement(parentElement, html) {
  if (!html || typeof html !== 'string') return;
  // Simple regex parser for basic elements
  const tagRegex = /<([a-zA-Z0-9\-]+)([^>]*)>([\s\S]*?)<\/\1>|<([a-zA-Z0-9\-]+)([^>]*)\/>|<([a-zA-Z0-9\-]+)([^>]*)>/g;
  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    const tagName = match[1] || match[4] || match[6];
    const attrStr = match[2] || match[5] || match[7] || '';
    const inner = match[3] || '';

    const el = new DOMElement(tagName);
    const attrRegex = /([a-zA-Z0-9\-:_]+)(?:=["']([^"']*)["'])?/g;
    let attrMatch;
    while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
      el.setAttribute(attrMatch[1], attrMatch[2] !== undefined ? attrMatch[2] : '');
    }
    if (inner && !match[4]) {
      el.innerHTML = inner;
    }
    parentElement.appendChild(el);
  }
}

// ============================================================================
// 3. Document Simulator
// ============================================================================
class DocumentMock extends DOMNode {
  constructor() {
    super(9, '#document');
    this.documentElement = new DOMElement('HTML');
    this.head = new DOMElement('HEAD');
    this.body = new DOMElement('BODY');
    this.appendChild(this.documentElement);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.elementsById = new Map();
  }

  createElement(tagName) {
    const tag = tagName.toUpperCase();
    if (tag === 'CANVAS') return new HTMLCanvasElementMock();
    return new DOMElement(tagName);
  }

  getElementById(id) {
    // Traverse body to find element by id
    const res = this.body.querySelector(`#${id}`);
    return res || this.head.querySelector(`#${id}`) || null;
  }

  querySelector(selector) {
    return this.body.querySelector(selector) || this.head.querySelector(selector) || null;
  }

  querySelectorAll(selector) {
    const bodyMatches = this.body.querySelectorAll(selector);
    const headMatches = this.head.querySelectorAll(selector);
    return [...bodyMatches, ...headMatches];
  }
}

// ============================================================================
// 4. HTML Canvas Element & 2D Context Mock
// ============================================================================
class Canvas2DContextMock {
  constructor(canvas) {
    this.canvas = canvas;
    this.drawCalls = [];
  }
  drawImage(image, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight) {
    this.drawCalls.push({ image, args: Array.from(arguments).slice(1) });
  }
  fillRect(x, y, w, h) {
    this.drawCalls.push({ type: 'fillRect', x, y, w, h });
  }
  clearRect(x, y, w, h) {
    this.drawCalls.push({ type: 'clearRect', x, y, w, h });
  }
}

class HTMLCanvasElementMock extends DOMElement {
  constructor() {
    super('CANVAS');
    this.width = 300;
    this.height = 150;
    this._ctx = new Canvas2DContextMock(this);
  }
  getContext(type) {
    if (type === '2d') return this._ctx;
    return null;
  }
  toDataURL(type = 'image/png', quality = 0.92) {
    // Generate valid JPEG/PNG base64 mock Data URL proportional to dimensions
    const byteSize = Math.max(1024, Math.min(65536, Math.round(this.width * this.height * 0.15 * quality)));
    const fakeData = 'A'.repeat(byteSize);
    return `data:${type};base64,${fakeData}`;
  }
}

// ============================================================================
// 5. Leaflet (L) Mock Library
// ============================================================================
function createLeafletMock() {
  const instances = {
    maps: [],
    polygons: [],
    layerGroups: [],
    markers: []
  };

  class LayerGroupMock {
    constructor() {
      this.layers = [];
      instances.layerGroups.push(this);
    }
    addTo(map) {
      this.map = map;
      return this;
    }
    addLayer(layer) {
      this.layers.push(layer);
      return this;
    }
    removeLayer(layer) {
      const idx = this.layers.indexOf(layer);
      if (idx !== -1) this.layers.splice(idx, 1);
      return this;
    }
    clearLayers() {
      this.layers = [];
      return this;
    }
    getLayers() {
      return [...this.layers];
    }
  }

  class PolygonMock {
    constructor(latlngs, options = {}) {
      this.latlngs = latlngs;
      this.options = { ...options };
      this.tooltip = null;
      this.popup = null;
      this.events = new Map();
      instances.polygons.push(this);
    }
    addTo(target) {
      if (target && typeof target.addLayer === 'function') target.addLayer(this);
      return this;
    }
    setStyle(newOpts) {
      Object.assign(this.options, newOpts);
      return this;
    }
    bindTooltip(content, opts = {}) {
      this.tooltip = { content, opts };
      return this;
    }
    bindPopup(content, opts = {}) {
      this.popup = { content, opts, isOpen: false };
      return this;
    }
    openPopup() {
      if (this.popup) this.popup.isOpen = true;
      return this;
    }
    closePopup() {
      if (this.popup) this.popup.isOpen = false;
      return this;
    }
    on(event, handler) {
      if (!this.events.has(event)) this.events.set(event, []);
      this.events.get(event).push(handler);
      return this;
    }
    fire(event) {
      const list = this.events.get(event) || [];
      list.forEach(h => h.call(this, { target: this }));
    }
    getBounds() {
      return {
        pad: () => this.getBounds(),
        isValid: () => true
      };
    }
  }

  class MarkerMock {
    constructor(latlng, options = {}) {
      this.latlng = latlng;
      this.options = { ...options };
      this.popup = null;
      this.events = new Map();
      instances.markers.push(this);
    }
    addTo(target) {
      if (target && typeof target.addLayer === 'function') target.addLayer(this);
      return this;
    }
    bindPopup(content, opts = {}) {
      this.popup = { content, opts };
      return this;
    }
    on(event, handler) {
      if (!this.events.has(event)) this.events.set(event, []);
      this.events.get(event).push(handler);
      return this;
    }
    fire(event) {
      const list = this.events.get(event) || [];
      list.forEach(h => h.call(this, { target: this }));
    }
  }

  class MapMock {
    constructor(elementId, options = {}) {
      this.elementId = elementId;
      this.options = options;
      this.center = options.center || [18.2365, 100.1902];
      this.zoom = options.zoom || 15;
      this.layers = [];
      this.events = new Map();
      this.fitBoundsCalls = [];
      instances.maps.push(this);
    }
    setView(center, zoom) {
      this.center = center;
      if (zoom !== undefined) this.zoom = zoom;
      return this;
    }
    addLayer(layer) {
      this.layers.push(layer);
      return this;
    }
    removeLayer(layer) {
      const idx = this.layers.indexOf(layer);
      if (idx !== -1) this.layers.splice(idx, 1);
      return this;
    }
    fitBounds(bounds, opts) {
      this.fitBoundsCalls.push({ bounds, opts });
      return this;
    }
    on(event, handler) {
      if (!this.events.has(event)) this.events.set(event, []);
      this.events.get(event).push(handler);
      return this;
    }
    fire(event, data) {
      const list = this.events.get(event) || [];
      list.forEach(h => h.call(this, { target: this, ...data }));
    }
  }

  const L = {
    instances,
    map: (id, opts) => new MapMock(id, opts),
    tileLayer: (url, opts) => ({ url, opts, addTo: () => ({}) }),
    layerGroup: () => new LayerGroupMock(),
    polygon: (coords, opts) => new PolygonMock(coords, opts),
    polyline: (coords, opts) => ({ coords, opts, addTo: () => ({}) }),
    marker: (latlng, opts) => new MarkerMock(latlng, opts),
    divIcon: (opts) => ({ opts, _isDivIcon: true }),
    tooltip: (opts) => ({ opts }),
    popup: (opts) => ({ opts }),
    latLngBounds: (coords) => ({ coords, isValid: () => true })
  };

  return L;
}

// ============================================================================
// 6. FileReader & Image Mocks for Asynchronous Media Testing
// ============================================================================
class FileReaderMock {
  constructor() {
    this.result = null;
    this.onload = null;
    this.onerror = null;
  }
  readAsDataURL(file) {
    process.nextTick(() => {
      if (!file || file.error) {
        if (typeof this.onerror === 'function') this.onerror(new Error('FileReader error'));
      } else {
        this.result = file.dataUrl || `data:${file.type || 'image/jpeg'};base64,QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo=`;
        if (typeof this.onload === 'function') this.onload({ target: this });
      }
    });
  }
}

class ImageMock {
  constructor() {
    this._src = '';
    this.width = 1200;
    this.height = 800;
    this.onload = null;
    this.onerror = null;
  }
  get src() {
    return this._src;
  }
  set src(val) {
    this._src = String(val);
    process.nextTick(() => {
      if (this._src.includes('error') || this._src === 'corrupt') {
        if (typeof this.onerror === 'function') this.onerror(new Error('Image failed to load'));
      } else {
        if (typeof this.onload === 'function') this.onload({ target: this });
      }
    });
  }
}

// ============================================================================
// 7. Sandbox Environment Loader (HTML + JS evaluation in Node VM)
// ============================================================================
function loadSandboxEnvironment(options = {}) {
  const {
    page = 'index.html',
    scripts = ['js/data.js', 'js/auth.js', 'js/gis.js'],
    seedStorage = {},
    enableReferenceContracts = false
  } = options;

  const htmlPath = path.join(ROOT_DIR, page);
  const rawHtml = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : '<html><body></body></html>';

  const doc = new DocumentMock();
  const headMatch = rawHtml.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  if (headMatch) parseHTMLIntoElement(doc.head, headMatch[1]);
  const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) parseHTMLIntoElement(doc.body, bodyMatch[1]);
  else parseHTMLIntoElement(doc.body, rawHtml);

  const localStorage = new StorageMock();
  const sessionStorage = new StorageMock();

  for (const [k, v] of Object.entries(seedStorage)) {
    localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }

  const L = createLeafletMock();

  const lucide = {
    createIcons: () => {}
  };

  const windowMock = {
    document: doc,
    localStorage,
    sessionStorage,
    L,
    lucide,
    showToast: () => {},
    currentUser: null,
    FileReader: FileReaderMock,
    Image: ImageMock,
    HTMLCanvasElement: HTMLCanvasElementMock,
    location: { href: page },
    navigator: { userAgent: 'NodeTestHarness/1.0' },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Promise,
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  windowMock.window = windowMock;
  windowMock.globalThis = windowMock;
  doc.defaultView = windowMock;

  const context = vm.createContext(windowMock);

  // If contract verification is enabled, inject the formal contract blueprints from PROJECT.md
  if (enableReferenceContracts || process.env.TEST_HARNESS_VERIFY_CONTRACTS === 'true') {
    injectReferenceContracts(context);
  }

  // Load requested application JS files
  for (const scriptRelPath of scripts) {
    const fullPath = path.join(ROOT_DIR, scriptRelPath);
    if (fs.existsSync(fullPath)) {
      let code = fs.readFileSync(fullPath, 'utf8');
      // Convert top-level `const ` and `let ` to `var ` so they bind to the VM context
      code = code.replace(/^(const|let)\s+([a-zA-Z0-9_$]+)/gm, 'var $2');
      try {
        vm.runInContext(code, context, { filename: scriptRelPath });
      } catch (err) {
        console.error(`Error loading ${scriptRelPath} into sandbox:`, err.message);
      }
    }
  }

  return {
    window: windowMock,
    document: doc,
    localStorage,
    L,
    context
  };
}

// Reference contract injection for verification testing (--verify-suite mode)
function injectReferenceContracts(ctx) {
  // Agricultural Owner Color Palette (PROJECT.md §1)
  ctx.OWNER_COLOR_PALETTE = [
    { id: "emerald", color: "#059669", stroke: "#047857", name: "เขียวมรกต" },
    { id: "blue",    color: "#2563eb", stroke: "#1d4ed8", name: "น้ำเงินคราม" },
    { id: "amber",   color: "#d97706", stroke: "#b45309", name: "เหลืองทองอำพัน" },
    { id: "purple",  color: "#7c3aed", stroke: "#6d28d9", name: "ม่วงอเมทิสต์" },
    { id: "rose",    color: "#e11d48", stroke: "#be123c", name: "แดงกุหลาบ" },
    { id: "teal",    color: "#0d9488", stroke: "#0f766e", name: "เขียวหัวเป็ด" },
    { id: "orange",  color: "#ea580c", stroke: "#c2410c", name: "ส้มแสด" },
    { id: "jade",    color: "#16a34a", stroke: "#15803d", name: "เขียวหยก" },
    { id: "sky",     color: "#0284c7", stroke: "#0369a1", name: "ฟ้าคราม" },
    { id: "fuchsia", color: "#c026d3", stroke: "#a21caf", name: "ม่วงบานเย็น" },
    { id: "bronze",  color: "#ca8a04", stroke: "#a16207", name: "ทองสัมฤทธิ์" },
    { id: "indigo",  color: "#4f46e5", stroke: "#4338ca", name: "ครามเข้ม" }
  ];

  ctx.getOwnerDefaultColor = function(memberIdOrName) {
    if (!memberIdOrName) return ctx.OWNER_COLOR_PALETTE[0].color;
    const specificMap = {
      "M-02": ctx.OWNER_COLOR_PALETTE[0].color,
      "M-03": ctx.OWNER_COLOR_PALETTE[1].color,
      "M-04": ctx.OWNER_COLOR_PALETTE[2].color,
      "M-05": ctx.OWNER_COLOR_PALETTE[3].color,
      "M-06": ctx.OWNER_COLOR_PALETTE[4].color,
      "F-01": ctx.OWNER_COLOR_PALETTE[7].color
    };
    if (specificMap[memberIdOrName]) return specificMap[memberIdOrName];
    let hash = 0;
    const str = String(memberIdOrName);
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return ctx.OWNER_COLOR_PALETTE[Math.abs(hash) % ctx.OWNER_COLOR_PALETTE.length].color;
  };

  ctx.compressImageToDataUrl = function(file, maxWidth = 800, quality = 0.75) {
    return new Promise((resolve, reject) => {
      if (!file || (file.type && !file.type.startsWith('image/'))) {
        return reject(new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพ'));
      }
      const reader = new ctx.FileReader();
      reader.onerror = reject;
      reader.onload = (e) => {
        const img = new ctx.Image();
        img.onerror = reject;
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = new ctx.HTMLCanvasElement();
          canvas.width = width;
          canvas.height = height;
          const c2d = canvas.getContext('2d');
          c2d.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  ctx.SAMPLE_FARM_ASSETS = [
    { id: "sample-01", title: "แปลงต้นกล้าข้าว กข43", url: "https://images.unsplash.com/sample-01.jpg" },
    { id: "sample-02", title: "รวงข้าวหอมมะลิ 105", url: "https://images.unsplash.com/sample-02.jpg" },
    { id: "sample-03", title: "การตรวจตัดข้าวพันธุ์ปน", url: "https://images.unsplash.com/sample-03.jpg" },
    { id: "sample-04", title: "รถไถตีเทือกเลเซอร์", url: "https://images.unsplash.com/sample-04.jpg" }
  ];

  ctx.createFallbackFarmSvg = function(title, subtitle) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360"><text>${title}</text></svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  };
}

// ============================================================================
// 8. Test Assertion Library
// ============================================================================
class AssertionError extends Error {
  constructor(message, actual, expected) {
    super(message);
    this.name = 'AssertionError';
    this.actual = actual;
    this.expected = expected;
  }
}

const assert = {
  ok: (condition, msg = 'Expected truthy value') => {
    if (!condition) throw new AssertionError(msg, condition, true);
  },
  equal: (actual, expected, msg) => {
    if (actual != expected) {
      throw new AssertionError(msg || `Expected ${expected} but got ${actual}`, actual, expected);
    }
  },
  strictEqual: (actual, expected, msg) => {
    if (actual !== expected) {
      throw new AssertionError(msg || `Expected ${expected} (strict) but got ${actual}`, actual, expected);
    }
  },
  notEqual: (actual, expected, msg) => {
    if (actual == expected) {
      throw new AssertionError(msg || `Expected value different from ${expected}`, actual, expected);
    }
  },
  deepEqual: (actual, expected, msg) => {
    const aJson = JSON.stringify(actual);
    const eJson = JSON.stringify(expected);
    if (aJson !== eJson) {
      throw new AssertionError(msg || `Deep equality mismatch:\nActual:   ${aJson}\nExpected: ${eJson}`, actual, expected);
    }
  },
  includes: (haystack, needle, msg) => {
    if (!haystack || !haystack.includes(needle)) {
      throw new AssertionError(msg || `Expected '${haystack}' to include '${needle}'`, haystack, needle);
    }
  },
  match: (str, regex, msg) => {
    if (!regex.test(String(str))) {
      throw new AssertionError(msg || `Expected '${str}' to match regex ${regex}`, str, regex);
    }
  },
  throws: (fn, expectedErrorRegex, msg) => {
    let threw = false;
    let thrownError = null;
    try {
      fn();
    } catch (e) {
      threw = true;
      thrownError = e;
    }
    if (!threw) {
      throw new AssertionError(msg || 'Expected function to throw error', null, 'Error');
    }
    if (expectedErrorRegex && !expectedErrorRegex.test(String(thrownError.message || thrownError))) {
      throw new AssertionError(`Error message '${thrownError.message}' did not match ${expectedErrorRegex}`);
    }
  },
  doesNotThrow: (fn, msg) => {
    try {
      fn();
    } catch (e) {
      throw new AssertionError(msg || `Expected function not to throw, but caught: ${e.message}`, null, null);
    }
  },
  rejects: async (promise, expectedErrorRegex, msg) => {
    let rejected = false;
    let rejectionError = null;
    try {
      await promise;
    } catch (e) {
      rejected = true;
      rejectionError = e;
    }
    if (!rejected) {
      throw new AssertionError(msg || 'Expected promise to reject', null, 'Rejection');
    }
    if (expectedErrorRegex && !expectedErrorRegex.test(String(rejectionError.message || rejectionError))) {
      throw new AssertionError(`Rejection message '${rejectionError.message}' did not match ${expectedErrorRegex}`);
    }
  }
};

// ============================================================================
// 9. Test Suite Definition Registry
// ============================================================================
const registeredSuites = [];
let currentSuite = null;

function describe(suiteTitle, suiteFn, suiteMeta = {}) {
  const suite = {
    title: suiteTitle,
    target: suiteMeta.target || 'legacy',
    tests: [],
    beforeAllFns: [],
    afterAllFns: [],
    beforeEachFns: [],
    afterEachFns: []
  };
  const prevSuite = currentSuite;
  currentSuite = suite;
  registeredSuites.push(suite);
  suiteFn();
  currentSuite = prevSuite;
}

function it(testTitle, testFn, meta = {}) {
  if (!currentSuite) {
    throw new Error(`Test '${testTitle}' must be inside a describe() block`);
  }
  currentSuite.tests.push({
    title: testTitle,
    fn: testFn,
    meta: {
      target: meta.target || currentSuite.target || 'legacy',
      tier: meta.tier || 1,
      feature: meta.feature || 'F1',
      milestone: meta.milestone || 'M1',
      req: meta.req || ''
    }
  });
}

function beforeAll(fn) {
  if (currentSuite) currentSuite.beforeAllFns.push(fn);
}

function afterAll(fn) {
  if (currentSuite) currentSuite.afterAllFns.push(fn);
}

function beforeEach(fn) {
  if (currentSuite) currentSuite.beforeEachFns.push(fn);
}

function afterEach(fn) {
  if (currentSuite) currentSuite.afterEachFns.push(fn);
}

// Clear registry between runs if needed
function resetRegistry() {
  registeredSuites.length = 0;
  currentSuite = null;
}

module.exports = {
  ROOT_DIR,
  StorageMock,
  DOMElement,
  DocumentMock,
  HTMLCanvasElementMock,
  FileReaderMock,
  ImageMock,
  createLeafletMock,
  loadSandboxEnvironment,
  assert,
  AssertionError,
  describe,
  it,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  registeredSuites,
  resetRegistry
};
