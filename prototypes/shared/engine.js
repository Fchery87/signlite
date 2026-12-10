/* SignLite Interactive AAA Prototype Engine
   Zero network dependencies. Runs directly in any modern browser.
   Powers all screens, interactive placement editing, Bézier signature capture,
   white-background removal preview, batch last-page anchoring, presets, and modals. */

(function () {
  const INK_COLORS = [
    { id: 'black', label: 'Charcoal', hex: '#141413' },
    { id: 'blue', label: 'Fountain Blue', hex: '#1B438A' },
    { id: 'navy', label: 'Archival Navy', hex: '#0F2544' }
  ];

  const DATE_FORMATS = [
    { id: 'MMM d, yyyy', format: (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) },
    { id: 'yyyy-MM-dd', format: (d) => d.toISOString().slice(0, 10) },
    { id: 'MM/dd/yyyy', format: (d) => `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}` }
  ];

  function makeSignatureSvgDataUrl(kind, colorHex) {
    if (kind === 'initials') {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 96" width="360" height="192">
        <path d="M26 70 C34 40, 48 16, 62 18 C72 20, 56 64, 52 74 C60 54, 78 30, 88 32 C94 34, 80 62, 92 64 C104 66, 118 32, 134 22 C142 18, 132 54, 126 70 C134 52, 148 44, 156 54 C160 60, 146 72, 136 68"
          fill="none" stroke="${colorHex}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M22 80 C66 76, 118 72, 162 74" fill="none" stroke="${colorHex}" stroke-width="2.1" stroke-linecap="round" opacity="0.72"/>
      </svg>`;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 120" width="840" height="240">
      <path d="M22 84 C36 32, 62 12, 74 16 C84 20, 56 76, 48 90 C62 62, 86 38, 96 42 C102 44, 88 74, 102 74 C114 74, 124 44, 134 46 C142 48, 128 74, 142 74 C156 74, 164 46, 178 44 C190 42, 178 72, 194 72 C210 72, 224 22, 238 18 C246 16, 226 72, 222 84 C232 62, 250 48, 260 50 C268 52, 256 72, 270 72 C284 72, 294 46, 308 48 C318 50, 304 72, 320 72 C336 72, 352 44, 366 48 C374 50, 356 74, 378 70 C388 68, 396 60, 402 56"
        fill="none" stroke="${colorHex}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M36 96 C120 88, 264 84, 386 90" fill="none" stroke="${colorHex}" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function makeCheckSvgDataUrl(symbol, colorHex) {
    const path = symbol === 'check'
      ? 'M14 34 L28 48 L52 18'
      : 'M18 18 L48 48 M48 18 L18 48';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128">
      <path d="${path}" fill="none" stroke="${colorHex}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function formatDateValue(isoDate, formatId) {
    const parsed = new Date((isoDate || '2026-12-07') + 'T12:00:00');
    const formatter = DATE_FORMATS.find((f) => f.id === formatId) || DATE_FORMATS[0];
    return isNaN(parsed.getTime()) ? isoDate : formatter.format(parsed);
  }

  function createSampleDocuments() {
    return [
      {
        id: 'doc-1',
        name: 'Lease-Renewal-Unit-4B-2027.pdf',
        tenant: 'Elena Vance',
        unit: 'Unit 4B · 418 Mercer St',
        rent: '$2,450.00 / month',
        term: 'Jan 1, 2027 – Dec 31, 2027',
        pageCount: 3,
        status: 'placed',
        hasDigitalSig: false,
        needsReviewReason: null,
        placements: [
          { id: 'pl-1', type: 'signature', assetId: 'sig-blue', pageIndex: 2, anchor: 'last', x: 0.095, y: 0.562, w: 0.30, h: 0.075 },
          { id: 'pl-2', type: 'date', value: '2026-12-07', dateFormat: 'MMM d, yyyy', pageIndex: 2, anchor: 'last', x: 0.525, y: 0.592, w: 0.22, h: 0.042, fontSize: 11 },
          { id: 'pl-3', type: 'initials', assetId: 'init-blue', pageIndex: 0, anchor: 'fixed', x: 0.77, y: 0.865, w: 0.13, h: 0.055 },
          { id: 'pl-4', type: 'initials', assetId: 'init-blue', pageIndex: 1, anchor: 'fixed', x: 0.77, y: 0.865, w: 0.13, h: 0.055 },
          { id: 'pl-5', type: 'check', symbol: 'check', ink: '#141413', pageIndex: 2, anchor: 'last', x: 0.118, y: 0.352, w: 0.025, h: 0.022 }
        ]
      },
      {
        id: 'doc-2',
        name: 'Lease-Renewal-Unit-2A-2027.pdf',
        tenant: 'Marcus Chen',
        unit: 'Unit 2A · 418 Mercer St',
        rent: '$2,180.00 / month',
        term: 'Jan 1, 2027 – Dec 31, 2027',
        pageCount: 3,
        status: 'pending',
        hasDigitalSig: false,
        needsReviewReason: null,
        placements: []
      },
      {
        id: 'doc-3',
        name: 'Lease-Renewal-Unit-3D-PetAddendum.pdf',
        tenant: 'Priya Nair',
        unit: 'Unit 3D · 418 Mercer St',
        rent: '$2,620.00 / month',
        term: 'Jan 1, 2027 – Dec 31, 2027',
        pageCount: 4,
        status: 'pending',
        hasDigitalSig: false,
        needsReviewReason: null,
        placements: []
      },
      {
        id: 'doc-4',
        name: 'Lease-Renewal-Unit-5A-Countersigned.pdf',
        tenant: 'David Okafor',
        unit: 'Unit 5A · 418 Mercer St',
        rent: '$2,890.00 / month',
        term: 'Jan 1, 2027 – Dec 31, 2027',
        pageCount: 3,
        status: 'pending',
        hasDigitalSig: true,
        needsReviewReason: 'Contains existing digital signature — exporting invalidates it.',
        placements: []
      },
      {
        id: 'doc-5',
        name: 'Lease-Renewal-Unit-1C-ParkingRider.pdf',
        tenant: 'Hannah Lindqvist',
        unit: 'Unit 1C · 418 Mercer St',
        rent: '$2,340.00 / month',
        term: 'Jan 1, 2027 – Dec 31, 2027',
        pageCount: 5,
        status: 'pending',
        hasDigitalSig: false,
        needsReviewReason: null,
        placements: []
      },
      {
        id: 'doc-6',
        name: 'Lease-Renewal-Unit-6B-2027.pdf',
        tenant: 'Tomasz Kowalski',
        unit: 'Unit 6B · 418 Mercer St',
        rent: '$2,510.00 / month',
        term: 'Jan 1, 2027 – Dec 31, 2027',
        pageCount: 3,
        status: 'signed',
        hasDigitalSig: false,
        needsReviewReason: null,
        placements: [
          { id: 'pl-601', type: 'signature', assetId: 'sig-blue', pageIndex: 2, anchor: 'last', x: 0.095, y: 0.562, w: 0.30, h: 0.075 },
          { id: 'pl-602', type: 'date', value: '2026-12-07', dateFormat: 'MMM d, yyyy', pageIndex: 2, anchor: 'last', x: 0.525, y: 0.592, w: 0.22, h: 0.042, fontSize: 11 }
        ]
      }
    ];
  }

  function createInitialState(config) {
    const assets = [
      { id: 'sig-blue', kind: 'signature', label: 'Primary Signature (Blue)', source: 'drawn', ink: '#1B438A', src: makeSignatureSvgDataUrl('signature', '#1B438A') },
      { id: 'sig-black', kind: 'signature', label: 'Formal Signature (Black)', source: 'drawn', ink: '#141413', src: makeSignatureSvgDataUrl('signature', '#141413') },
      { id: 'init-blue', kind: 'initials', label: 'Initials (Blue)', source: 'drawn', ink: '#1B438A', src: makeSignatureSvgDataUrl('initials', '#1B438A') }
    ];

    const presets = [
      {
        id: 'preset-lease',
        name: 'Residential Lease Renewal',
        meta: 'Last-page signature + date + checkmark · Initials on pages 1–2',
        placements: [
          { type: 'signature', assetId: 'sig-blue', pageIndex: 0, anchor: 'last', x: 0.095, y: 0.562, w: 0.30, h: 0.075 },
          { type: 'date', value: '2026-12-07', dateFormat: 'MMM d, yyyy', pageIndex: 0, anchor: 'last', x: 0.525, y: 0.592, w: 0.22, h: 0.042, fontSize: 11 },
          { type: 'check', symbol: 'check', ink: '#141413', pageIndex: 0, anchor: 'last', x: 0.118, y: 0.352, w: 0.025, h: 0.022 },
          { type: 'initials', assetId: 'init-blue', pageIndex: 0, anchor: 'fixed', x: 0.77, y: 0.865, w: 0.13, h: 0.055 }
        ]
      },
      {
        id: 'preset-nda',
        name: 'Mutual NDA Countersign',
        meta: 'Last-page signature + printed name + date',
        placements: [
          { type: 'signature', assetId: 'sig-black', pageIndex: 0, anchor: 'last', x: 0.09, y: 0.69, w: 0.30, h: 0.075 },
          { type: 'text', value: 'Jordan Rivera\nManaging Partner', pageIndex: 0, anchor: 'last', x: 0.09, y: 0.79, w: 0.32, h: 0.065, fontSize: 10 },
          { type: 'date', value: '2026-12-07', dateFormat: 'MMM d, yyyy', pageIndex: 0, anchor: 'last', x: 0.54, y: 0.72, w: 0.22, h: 0.042, fontSize: 11 }
        ]
      }
    ];

    const docs = createSampleDocuments();
    const params = new URLSearchParams(window.location.search);
    const paramView = params.get('view');
    const paramModal = params.get('modal');
    const paramViewport = params.get('viewport');

    return {
      theme: config.theme,
      view: ['dropzone', 'queue', 'editor'].includes(paramView) ? paramView : (config.initialView || 'dropzone'),
      viewport: paramViewport === 'mobile' ? 'mobile' : 'desktop',
      hasResumableSession: true,
      documents: docs,
      selectedDocIds: new Set(['doc-2', 'doc-3', 'doc-5']),
      activeDocId: 'doc-1',
      activePageIndex: 2,
      selectedPlacementId: 'pl-1',
      editingTextId: null,
      armedTool: null, // { type: 'signature'|'initials'|'date'|'text'|'check'|'cross', assetId? }
      zoom: 'fit', // 'fit' | 'width' | 1 | 1.5
      filter: 'all',
      search: '',
      assets,
      primaryAssetId: 'sig-blue',
      presets,
      history: { past: [], future: [] },
      copiedPlacement: null,
      modal: paramModal || null, // 'draw' | 'type' | 'upload' | 'batch-copy' | 'local-data' | 'shortcuts' | 'save-preset' | 'privacy-audit'
      batchCopySourceId: 'doc-1',
      batchAnchorMode: 'last', // 'last' | 'fixed'
      batchProgress: null, // { done, total }
      mobilePanel: null, // 'pages' | 'tools' | null
      saveStatus: 'Saved.',
      toasts: [],
      drawState: { kind: 'signature', ink: '#1B438A', weight: 3.4, strokes: [] },
      typeState: { kind: 'signature', text: 'Jordan Rivera', font: 'SignLite Caveat', ink: '#1B438A' },
      uploadState: { kind: 'signature', removeBg: true, threshold: 215, fileName: 'scanned-sig-photo.jpg' }
    };
  }

  function renderSimulatedPageHtml(doc, pageIndex) {
    const isLast = pageIndex === doc.pageCount - 1;
    const pageNum = pageIndex + 1;

    if (pageIndex === 0) {
      return `
        <div class="doc-letterhead">
          <div class="doc-brand">Mercer Residential Holdings</div>
          <div class="doc-ref">REF ${doc.id.toUpperCase()}-2027 · PAGE 1 OF ${doc.pageCount}</div>
        </div>
        <h2 class="doc-title">Residential Lease Renewal Agreement</h2>
        <p class="doc-subtitle">Executed electronically · Standard Fixed-Term Renewal Instrument</p>

        <div class="doc-meta-grid">
          <div><div class="doc-meta-label">Lessee (Tenant)</div><div class="doc-meta-val">${doc.tenant}</div></div>
          <div><div class="doc-meta-label">Premises</div><div class="doc-meta-val">${doc.unit}</div></div>
          <div><div class="doc-meta-label">Monthly Rent</div><div class="doc-meta-val">${doc.rent}</div></div>
          <div><div class="doc-meta-label">Renewal Term</div><div class="doc-meta-val">${doc.term}</div></div>
        </div>

        <div class="doc-clause">
          <div class="doc-clause-h">1. Continuation of Original Lease Terms</div>
          <p class="doc-p">This Renewal Agreement extends the existing Residential Lease Agreement between Landlord and Tenant for the Premises identified above. Except as expressly modified herein, all covenants, rules, security deposit provisions, and maintenance obligations of the original lease remain in full force and effect throughout the Renewal Term.</p>
        </div>
        <div class="doc-clause">
          <div class="doc-clause-h">2. Rent Schedule &amp; Payment Method</div>
          <p class="doc-p">Tenant agrees to pay the Monthly Rent stated above on or before the first (1st) calendar day of each month during the Renewal Term. Payments received after the fifth (5th) day shall be subject to the late administration schedule set forth in Section 4 of the master agreement.</p>
        </div>
        <div class="doc-clause">
          <div class="doc-clause-h">3. Occupancy, Quiet Enjoyment &amp; Notice</div>
          <p class="doc-p">The Premises shall continue to be occupied exclusively as a private residential dwelling by the named Lessee(s). Written notice of intent to vacate or renew at the conclusion of this term must be delivered no fewer than sixty (60) days prior to expiration.</p>
        </div>
        <div class="doc-clause">
          <div class="doc-clause-h">4. Electronic Execution</div>
          <p class="doc-p">The parties acknowledge and agree that this Renewal Agreement may be executed by visual or electronic signature and delivered in PDF form, and that such executed copy shall be deemed an original instrument for all lawful purposes.</p>
        </div>
        <div class="doc-initial-box">Landlord Initials</div>
        <div class="doc-footer"><span>${doc.name}</span><span>Page ${pageNum} of ${doc.pageCount}</span></div>
      `;
    }

    if (!isLast) {
      const clauseBase = pageIndex * 3 + 2;
      return `
        <div class="doc-letterhead">
          <div class="doc-brand">Mercer Residential Holdings</div>
          <div class="doc-ref">ADDENDUM &amp; CONDITIONS · PAGE ${pageNum} OF ${doc.pageCount}</div>
        </div>
        <h2 class="doc-title">Property Conditions &amp; Rider ${pageIndex === 1 ? 'A' : 'B — Supplemental'}</h2>
        <p class="doc-subtitle">Applies to ${doc.unit} · Tenant: ${doc.tenant}</p>

        <div class="doc-clause">
          <div class="doc-clause-h">${clauseBase}. Maintenance &amp; Preventive Inspection</div>
          <p class="doc-p">Landlord shall maintain structural systems, HVAC equipment, and common facilities in habitable condition. Tenant shall promptly notify management of water intrusion, smoke detector faults, or appliance defects to prevent secondary property damage.</p>
        </div>
        <div class="doc-clause">
          <div class="doc-clause-h">${clauseBase + 1}. Utilities, Insurance &amp; Subletting</div>
          <p class="doc-p">Tenant shall maintain active renter's liability coverage of not less than $100,000 naming Landlord as an interested party. Assignment or short-term subletting without prior written consent constitutes a material breach of this Renewal Agreement.</p>
        </div>
        <div class="doc-clause">
          <div class="doc-clause-h">${clauseBase + 2}. Building Disclosures &amp; Smoke-Free Policy</div>
          <p class="doc-p">All interior units, balconies, and stairwells are designated strictly smoke-free. Receipt of the annual lead-paint disclosure, municipal recycling schedule, and emergency contact sheet is confirmed upon execution of the final signature page.</p>
        </div>
        <div class="doc-clause">
          <div class="doc-clause-h">${clauseBase + 3}. Addendum Scope</div>
          <p class="doc-p">Where this rider supplements unit-specific amenities (including assigned storage, pet authorization, or garage access), those schedules are incorporated by reference and govern in the event of any conflict with general building regulations.</p>
        </div>
        <div class="doc-initial-box">Landlord Initials</div>
        <div class="doc-footer"><span>${doc.name}</span><span>Page ${pageNum} of ${doc.pageCount}</span></div>
      `;
    }

    return `
      <div class="doc-letterhead">
        <div class="doc-brand">Mercer Residential Holdings</div>
        <div class="doc-ref">EXECUTION PAGE · PAGE ${pageNum} OF ${doc.pageCount}</div>
      </div>
      <h2 class="doc-title">Execution &amp; Final Acknowledgment</h2>
      <p class="doc-subtitle">${doc.unit} · ${doc.tenant} · Term: ${doc.term}</p>

      <div class="doc-clause">
        <div class="doc-clause-h">Final Verification &amp; Disclosures</div>
        <p class="doc-p">By signing below, each party affirms that they have read this Renewal Agreement and all attached pages in full, agree to the rent and renewal schedule of <strong>${doc.rent}</strong>, and authorize delivery of the signed copy in PDF format.</p>
      </div>

      <div style="margin: 28px 0 22px; padding: 14px 16px; border: 1px solid #dedad1; background: #faf9f6;">
        <div class="doc-clause-h" style="margin-bottom: 10px;">Landlord Election (Check Applicable)</div>
        <div class="doc-check-row">
          <div class="doc-checkbox-box"></div>
          <span>Security deposit on file ($2,450.00) rolls forward without additional deposit due.</span>
        </div>
        <div class="doc-check-row">
          <div class="doc-checkbox-box"></div>
          <span>Updated annual inspection waived for renewal term.</span>
        </div>
      </div>

      <p class="doc-p" style="margin-top: 22px;">IN WITNESS WHEREOF, the parties have executed this Agreement as of the date indicated below.</p>

      <div class="doc-sig-grid">
        <div class="doc-sig-block">
          <div style="height: 54px;"></div>
          <div class="doc-sig-line"><span>Landlord / Authorized Agent Signature</span><span>X</span></div>
          <div style="height: 22px;"></div>
          <div class="doc-sig-line"><span>Printed Name &amp; Title</span><span></span></div>
        </div>
        <div class="doc-sig-block">
          <div style="height: 54px;"></div>
          <div class="doc-sig-line"><span>Date Signed</span><span></span></div>
          <div style="height: 22px;"></div>
          <div class="doc-sig-line"><span>Tenant Counter-Signature (${doc.tenant})</span><span>Pending</span></div>
        </div>
      </div>

      <div class="doc-footer"><span>${doc.name}</span><span>Page ${pageNum} of ${doc.pageCount} (Final)</span></div>
    `;
  }

  function resolveEffectivePage(placement, docPageCount) {
    if (placement.anchor === 'last') return Math.max(0, docPageCount - 1);
    return placement.pageIndex;
  }

  function clonePlacementsForTarget(sourceDoc, targetDoc, anchorMode) {
    const out = [];
    for (const pl of sourceDoc.placements) {
      let targetPage = pl.pageIndex;
      const isSourceLast = pl.pageIndex === sourceDoc.pageCount - 1;
      if (anchorMode === 'last' && (pl.anchor === 'last' || isSourceLast)) {
        targetPage = targetDoc.pageCount - 1;
      }
      if (targetPage >= targetDoc.pageCount) {
        return { ok: false, reason: `Missing page ${targetPage + 1} (document has ${targetDoc.pageCount} pages).` };
      }
      out.push({
        ...pl,
        id: 'pl-' + Math.random().toString(36).slice(2, 9),
        pageIndex: targetPage,
        anchor: anchorMode === 'last' && isSourceLast ? 'last' : pl.anchor
      });
    }
    return { ok: true, placements: out };
  }

  window.mountSignLitePrototype = function mountSignLitePrototype(config) {
    const state = createInitialState(config);
    const root = document.getElementById('app-root');
    const modalRoot = document.getElementById('modal-root');
    const toastRoot = document.getElementById('toast-root');

    function pushToast(message) {
      const id = 't-' + Math.random().toString(36).slice(2, 8);
      state.toasts.push({ id, message });
      renderToasts();
      setTimeout(() => {
        state.toasts = state.toasts.filter((t) => t.id !== id);
        renderToasts();
      }, 3600);
    }

    function snapshotHistory() {
      state.history.past.push(JSON.parse(JSON.stringify(state.documents)));
      if (state.history.past.length > 30) state.history.past.shift();
      state.history.future = [];
      state.saveStatus = 'Saving…';
      setTimeout(() => {
        state.saveStatus = 'Saved.';
        const el = document.querySelector('[data-save-status]');
        if (el) el.textContent = state.saveStatus;
      }, 350);
    }

    function getActiveDoc() {
      return state.documents.find((d) => d.id === state.activeDocId) || state.documents[0] || null;
    }

    function getAsset(id) {
      return state.assets.find((a) => a.id === id) || state.assets[0];
    }

    function computeScale() {
      if (state.viewport === 'mobile') return 0.56;
      if (state.zoom === 'fit') return 0.86;
      if (state.zoom === 'width') return 1.06;
      return Number(state.zoom) || 1;
    }

    function renderToasts() {
      toastRoot.innerHTML = state.toasts
        .map((t) => `<div class="toast-item" role="status"><span>${t.message}</span><button type="button" class="btn-icon-subtle" data-dismiss-toast="${t.id}" aria-label="Dismiss">✕</button></div>`)
        .join('');
    }

    function renderProtoBar() {
      const bar = document.getElementById('proto-bar');
      if (!bar) return;
      const themes = [
        { id: 'atelier', label: '01 Atelier Paper', href: 'atelier-paper.html' },
        { id: 'precision', label: '02 Precision Studio', href: 'precision-studio.html' },
        { id: 'drafting', label: '03 Drafting Desk', href: 'drafting-desk.html' }
      ];
      bar.innerHTML = `
        <div class="proto-bar-group">
          <a href="index.html" class="proto-pill">← All Prototypes</a>
          <span class="proto-sep"></span>
          ${themes.map((t) => `<a href="${t.href}" class="proto-pill ${t.id === state.theme ? 'is-active' : ''}">${t.label}</a>`).join('')}
        </div>
        <div class="proto-bar-group">
          <span class="proto-bar-label">Screen</span>
          <button type="button" class="proto-pill ${state.view === 'dropzone' ? 'is-active' : ''}" data-nav-view="dropzone">Drop Zone</button>
          <button type="button" class="proto-pill ${state.view === 'queue' ? 'is-active' : ''}" data-nav-view="queue">Batch Queue</button>
          <button type="button" class="proto-pill ${state.view === 'editor' ? 'is-active' : ''}" data-nav-view="editor">Editor</button>
          <span class="proto-sep"></span>
          <span class="proto-bar-label">Modals</span>
          <button type="button" class="proto-pill" data-open-modal="draw">Draw</button>
          <button type="button" class="proto-pill" data-open-modal="type">Type</button>
          <button type="button" class="proto-pill" data-open-modal="upload">Upload</button>
          <button type="button" class="proto-pill" data-open-modal="batch-copy">Batch Copy</button>
          <span class="proto-sep"></span>
          <button type="button" class="proto-pill ${state.viewport === 'desktop' ? 'is-active' : ''}" data-viewport="desktop">Desktop</button>
          <button type="button" class="proto-pill ${state.viewport === 'mobile' ? 'is-active' : ''}" data-viewport="mobile">Mobile 390px</button>
        </div>
      `;
    }

    function renderHeader() {
      const doc = getActiveDoc();
      const placedCount = doc ? doc.placements.length : 0;
      const isPrecision = state.theme === 'precision';

      if (state.view === 'editor' && doc) {
        return `
          <header class="app-header">
            <div class="header-left">
              <button type="button" class="btn btn-ghost btn-sm" data-nav-view="queue">← <span class="hide-on-mobile">Documents</span></button>
              <div class="header-divider hide-on-mobile"></div>
              <div class="doc-title-cluster">
                <span class="doc-filename" title="${doc.name}">${doc.name}</span>
                <span class="badge-muted header-meta-hide">${doc.pageCount} pages</span>
                ${doc.hasDigitalSig ? `<span class="badge-warn header-meta-hide" title="Editing invalidates existing digital signatures">Digital sig</span>` : ''}
                <span class="save-pill header-meta-hide" data-save-status>${state.saveStatus}</span>
              </div>
            </div>
            <div class="header-center hide-on-mobile">
              <div class="segmented" role="group" aria-label="Zoom">
                ${[['fit', 'Fit'], ['width', 'Width'], [1, '100%'], [1.5, '150%']].map(([val, lbl]) => `
                  <button type="button" class="seg-btn ${String(state.zoom) === String(val) ? 'is-active' : ''}" data-zoom="${val}">${lbl}</button>
                `).join('')}
              </div>
              <div class="btn-group">
                <button type="button" class="btn btn-ghost btn-sm" data-action="undo" ${state.history.past.length === 0 ? 'disabled' : ''} title="Undo (Cmd+Z)">↶</button>
                <button type="button" class="btn btn-ghost btn-sm" data-action="redo" ${state.history.future.length === 0 ? 'disabled' : ''} title="Redo (Cmd+Shift+Z)">↷</button>
              </div>
            </div>
            <div class="header-right">
              <button type="button" class="btn btn-ghost btn-sm show-on-mobile" data-mobile-panel="pages">Pages</button>
              <button type="button" class="btn btn-secondary btn-sm show-on-mobile" data-mobile-panel="tools">Tools</button>
              ${state.documents.length > 1 ? `
                <button type="button" class="btn btn-secondary btn-sm hide-on-mobile" data-open-batch-copy="${doc.id}" ${placedCount === 0 ? 'disabled' : ''}>
                  Copy to ${state.documents.length - 1} docs${isPrecision ? ' <kbd class="kbd">B</kbd>' : ''}
                </button>
              ` : ''}
              <button type="button" class="btn btn-ghost btn-sm hide-on-mobile" data-open-modal="shortcuts" title="Keyboard shortcuts">?</button>
              <button type="button" class="btn btn-primary btn-sm" data-action="download-single" ${placedCount === 0 ? 'disabled' : ''}>
                Download<span class="hide-on-mobile"> PDF</span>${isPrecision ? ' <kbd class="kbd kbd-inv hide-on-mobile">⌘S</kbd>' : ''}
              </button>
            </div>
          </header>
        `;
      }

      return `
        <header class="app-header">
          <div class="header-left">
            <button type="button" class="brand-btn" data-nav-view="dropzone">
              <span class="brand-mark" aria-hidden="true">S</span>
              <span class="brand-name">SignLite</span>
            </button>
            ${state.view === 'queue' ? `
              <div class="header-divider hide-on-mobile"></div>
              <span class="header-context hide-on-mobile">${state.documents.length} documents in session</span>
              <span class="save-pill header-meta-hide" data-save-status>${state.saveStatus}</span>
            ` : ''}
          </div>
          <div class="header-right">
            <button type="button" class="privacy-chip" data-open-modal="privacy-audit" title="Inspect zero-network verification">
              <span class="status-dot dot-success"></span>
              <span>0 network requests</span>
              <span class="hide-on-mobile">· Offline ready</span>
            </button>
            <button type="button" class="btn btn-ghost btn-sm" data-open-modal="local-data">Local data</button>
            <button type="button" class="btn btn-ghost btn-sm hide-on-mobile" data-open-modal="shortcuts" title="Keyboard shortcuts">?</button>
          </div>
        </header>
      `;
    }

    function renderDropZone() {
      const primarySig = getAsset(state.primaryAssetId);
      const isPrecision = state.theme === 'precision';
      return `
        <div class="view-scroll dropzone-layout">
          ${state.hasResumableSession ? `
            <div class="resume-banner">
              <div class="resume-banner-copy">
                <span class="status-dot dot-accent"></span>
                <span><strong>Resume last session?</strong> 6 lease renewals · 1 signed, 1 placed · Saved locally 2 min ago</span>
              </div>
              <div class="resume-banner-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-action="start-fresh">Start fresh</button>
                <button type="button" class="btn btn-primary btn-sm" data-nav-view="queue">Resume session</button>
              </div>
            </div>
          ` : ''}

          <div class="dropzone-center">
            <div class="dropzone-card" id="dropzone-target">
              <div class="dropzone-eyebrow">Local-only PDF signing · CSP enforced</div>
              <h1 class="dropzone-title">Drop a PDF, or a whole stack.</h1>
              <p class="dropzone-sub">
                Sign once in your browser with saved signatures, anchor placements to the last page across a batch, and download instantly. Nothing ever leaves this device.
              </p>

              <div class="dropzone-actions">
                <button type="button" class="btn btn-primary btn-lg" data-action="demo-single">
                  Open single PDF → Editor${isPrecision ? ' <kbd class="kbd kbd-inv">1</kbd>' : ''}
                </button>
                <button type="button" class="btn btn-secondary btn-lg" data-action="demo-batch">
                  Load 6-doc batch → Queue${isPrecision ? ' <kbd class="kbd">6</kbd>' : ''}
                </button>
              </div>

              <div class="dropzone-hint-row">
                <span>1 PDF opens the editor immediately · 2+ PDFs open the batch queue · Up to 50 files / 500 MB</span>
              </div>
            </div>

            <div class="home-dock-grid">
              <div class="panel-card home-sig-card">
                <div class="panel-head">
                  <div>
                    <div class="panel-kicker">Saved Signature Library</div>
                    <div class="panel-title">${primarySig.label}</div>
                  </div>
                  <div class="btn-group">
                    <button type="button" class="btn btn-secondary btn-sm" data-open-modal="draw">Draw</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-open-modal="type">Type</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-open-modal="upload">Upload</button>
                  </div>
                </div>
                <div class="sig-preview-well">
                  <img src="${primarySig.src}" alt="${primarySig.label}" />
                </div>
                <div class="panel-foot">
                  <span>${state.assets.length} saved items · Stored in IndexedDB</span>
                  <button type="button" class="link-btn" data-open-modal="local-data">Export backup</button>
                </div>
              </div>

              <div class="panel-card home-presets-card">
                <div class="panel-head">
                  <div>
                    <div class="panel-kicker">Reusable Placement Presets</div>
                    <div class="panel-title">Sign recurring forms in one click</div>
                  </div>
                  <span class="badge-muted">${state.presets.length} saved</span>
                </div>
                <div class="preset-mini-list">
                  ${state.presets.map((p) => `
                    <div class="preset-mini-item">
                      <div>
                        <div class="preset-name">${p.name}</div>
                        <div class="preset-meta">${p.meta}</div>
                      </div>
                      <button type="button" class="btn btn-secondary btn-sm" data-apply-preset-home="${p.id}">Use</button>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderQueue() {
      const docs = state.documents;
      const primarySig = getAsset(state.primaryAssetId);
      const reviewCount = docs.filter((d) => d.needsReviewReason).length;
      const placedCount = docs.filter((d) => d.status === 'placed').length;
      const signedCount = docs.filter((d) => d.status === 'signed').length;
      const readyDownloadDocs = docs.filter((d) => d.placements.length > 0 && !d.needsReviewReason);
      const sourceTemplateDoc = docs.find((d) => d.placements.length > 0) || null;

      const filtered = docs.filter((d) => {
        if (state.filter === 'review' && !d.needsReviewReason) return false;
        if (state.filter === 'placed' && d.status !== 'placed') return false;
        if (state.filter === 'signed' && d.status !== 'signed') return false;
        if (state.search && !d.name.toLowerCase().includes(state.search.toLowerCase())) return false;
        return true;
      });

      const selectedList = docs.filter((d) => state.selectedDocIds.has(d.id));
      const allVisibleSelected = filtered.length > 0 && filtered.every((d) => state.selectedDocIds.has(d.id));

      return `
        <div class="view-scroll queue-layout">
          <div class="queue-container">
            <!-- Upgraded 2-step batch magic-moment workflow strip -->
            <div class="batch-strip">
              <div class="batch-strip-steps">
                <div class="batch-step ${sourceTemplateDoc ? 'is-done' : 'is-active'}">
                  <span class="step-num">${sourceTemplateDoc ? '✓' : '1'}</span>
                  <span>Place elements on one doc</span>
                </div>
                <span class="step-arrow">→</span>
                <div class="batch-step ${sourceTemplateDoc && placedCount < docs.length - 1 ? 'is-active' : placedCount >= docs.length - 1 ? 'is-done' : ''}">
                  <span class="step-num">2</span>
                  <span>Copy placements to stack (supports Last Page anchor)</span>
                </div>
                <span class="step-arrow">→</span>
                <div class="batch-step">
                  <span class="step-num">3</span>
                  <span>Download signed ZIP</span>
                </div>
              </div>
              <div class="batch-strip-cta">
                ${sourceTemplateDoc ? `
                  <button type="button" class="btn btn-primary btn-sm" data-open-batch-copy="${sourceTemplateDoc.id}">
                    Copy layout from ${sourceTemplateDoc.name.slice(0, 22)}… to all
                  </button>
                ` : `
                  <button type="button" class="btn btn-primary btn-sm" data-open-doc="${docs[0]?.id || ''}">
                    Open first document to place
                  </button>
                `}
              </div>
            </div>

            <div class="queue-grid">
              <main class="panel-card queue-main">
                <div class="queue-head">
                  <div>
                    <h1 class="queue-title">Documents</h1>
                    <p class="queue-summary">${docs.length} documents · ${readyDownloadDocs.length} ready for ZIP · ${reviewCount} waiting for review</p>
                  </div>
                  <div class="btn-group">
                    <button type="button" class="btn btn-secondary btn-sm" data-nav-view="dropzone">+ Add PDFs</button>
                    <button type="button" class="btn btn-primary btn-sm" data-action="download-batch-all" ${readyDownloadDocs.length === 0 || state.batchProgress ? 'disabled' : ''}>
                      ${state.batchProgress
                        ? `Signing ${state.batchProgress.done} of ${state.batchProgress.total}…`
                        : `Download ZIP (${readyDownloadDocs.length})`}
                    </button>
                  </div>
                </div>

                <div class="queue-toolbar">
                  <div class="segmented" role="group" aria-label="Filter documents">
                    <button type="button" class="seg-btn ${state.filter === 'all' ? 'is-active' : ''}" data-filter="all">All ${docs.length}</button>
                    <button type="button" class="seg-btn ${state.filter === 'placed' ? 'is-active' : ''}" data-filter="placed">Placed ${placedCount}</button>
                    <button type="button" class="seg-btn ${state.filter === 'review' ? 'is-active' : ''}" data-filter="review">Review ${reviewCount}</button>
                    <button type="button" class="seg-btn ${state.filter === 'signed' ? 'is-active' : ''}" data-filter="signed">Signed ${signedCount}</button>
                  </div>
                  <input type="search" class="text-input search-input" placeholder="Filter by filename…" value="${state.search}" data-search-input />
                </div>

                <div class="queue-table-wrap">
                  <table class="queue-table">
                    <thead>
                      <tr>
                        <th style="width:36px;"><input type="checkbox" ${allVisibleSelected ? 'checked' : ''} data-toggle-all aria-label="Select all" /></th>
                        <th>Document</th>
                        <th class="hide-on-mobile" style="width:76px;">Pages</th>
                        <th style="width:140px;">Status</th>
                        <th style="width:170px; text-align:right;">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${filtered.map((d) => {
                        const isSelected = state.selectedDocIds.has(d.id);
                        const badgeClass = d.needsReviewReason
                          ? 'status-warn'
                          : d.status === 'signed'
                            ? 'status-success'
                            : d.status === 'placed'
                              ? 'status-accent'
                              : 'status-muted';
                        const statusText = d.needsReviewReason
                          ? 'Needs review'
                          : d.status === 'signed'
                            ? 'Signed'
                            : d.status === 'placed'
                              ? `Placed (${d.placements.length})`
                              : 'Pending';
                        return `
                          <tr class="${isSelected ? 'is-row-selected' : ''}">
                            <td><input type="checkbox" ${isSelected ? 'checked' : ''} data-toggle-doc="${d.id}" aria-label="Select ${d.name}" /></td>
                            <td>
                              <button type="button" class="doc-row-name" data-open-doc="${d.id}">${d.name}</button>
                              <div class="doc-row-meta">
                                ${d.tenant} · ${d.unit}
                                ${d.hasDigitalSig ? `<span class="inline-warn-tag">Existing digital signature</span>` : ''}
                              </div>
                              ${d.needsReviewReason ? `<div class="doc-row-warn">${d.needsReviewReason}</div>` : ''}
                            </td>
                            <td class="hide-on-mobile mono-cell">${d.pageCount}p</td>
                            <td>
                              <span class="status-pill ${badgeClass}">
                                <span class="status-dot"></span>${statusText}
                              </span>
                            </td>
                            <td style="text-align:right;">
                              <div class="row-actions">
                                ${d.placements.length > 0 ? `<button type="button" class="btn btn-ghost btn-xs hide-on-mobile" data-open-batch-copy="${d.id}" title="Copy placements to stack">Copy to all</button>` : ''}
                                <button type="button" class="btn btn-secondary btn-xs" data-open-doc="${d.id}">
                                  ${d.needsReviewReason ? 'Review' : d.placements.length === 0 ? 'Sign' : 'Edit'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </main>

              <aside class="queue-rail">
                <div class="panel-card">
                  <div class="panel-head">
                    <div>
                      <div class="panel-kicker">Active Signature</div>
                      <div class="panel-title">${primarySig.label}</div>
                    </div>
                    <button type="button" class="btn btn-ghost btn-xs" data-action="cycle-primary-sig">Switch</button>
                  </div>
                  <div class="sig-preview-well">
                    <img src="${primarySig.src}" alt="${primarySig.label}" />
                  </div>
                  <div class="sig-card-actions">
                    <button type="button" class="btn btn-secondary btn-sm" data-open-modal="draw">Draw</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-open-modal="type">Type</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-open-modal="upload">Upload</button>
                  </div>
                </div>

                <div class="panel-card">
                  <div class="panel-head">
                    <div>
                      <div class="panel-kicker">Saved Presets</div>
                      <div class="panel-title">Apply reusable layout</div>
                    </div>
                  </div>
                  <div class="preset-mini-list">
                    ${state.presets.map((p) => `
                      <div class="preset-mini-item">
                        <div>
                          <div class="preset-name">${p.name}</div>
                          <div class="preset-meta">${p.meta}</div>
                        </div>
                        <button type="button" class="btn btn-secondary btn-xs" data-apply-preset-queue="${p.id}">Apply</button>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <div class="panel-card quiet-info-card">
                  <div class="quiet-info-title">Local-only guarantee</div>
                  <p class="quiet-info-text">
                    Files stay in browser memory and IndexedDB. Visible signatures are not certificate-backed digital signatures.
                  </p>
                </div>
              </aside>
            </div>
          </div>

          ${selectedList.length > 0 ? `
            <div class="selection-bar">
              <span class="selection-count"><strong>${selectedList.length}</strong> selected</span>
              <div class="selection-bar-actions">
                <button type="button" class="btn btn-on-dark-primary btn-sm" data-apply-preset-selected="preset-lease">
                  Apply Lease Preset (Last Page)
                </button>
                <button type="button" class="btn btn-on-dark-ghost btn-sm" data-action="download-selected">
                  Download Selected ZIP
                </button>
                <button type="button" class="btn btn-on-dark-ghost btn-sm" data-action="clear-selection">Clear</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    function renderEditor() {
      const doc = getActiveDoc();
      if (!doc) return renderDropZone();
      const scale = computeScale();
      const pageW = Math.round(612 * scale);
      const pageH = Math.round(792 * scale);
      const selectedPl = doc.placements.find((p) => p.id === state.selectedPlacementId) || null;
      const isPrecision = state.theme === 'precision';

      const sigAssets = state.assets.filter((a) => a.kind === 'signature');
      const initAssets = state.assets.filter((a) => a.kind === 'initials');

      return `
        <div class="editor-grid">
          <!-- Left Rail: Page Thumbnails + Placed Elements -->
          <aside class="editor-left-rail ${state.mobilePanel === 'pages' ? 'mobile-open' : ''}">
            <div class="rail-section rail-pages-section">
              <div class="rail-header">
                <span>Pages (${doc.pageCount})</span>
                <button type="button" class="btn btn-ghost btn-xs show-on-mobile" data-mobile-panel="">Close</button>
              </div>
              <div class="thumb-list">
                ${Array.from({ length: doc.pageCount }, (_, idx) => {
                  const countOnPage = doc.placements.filter((p) => p.pageIndex === idx).length;
                  const isLast = idx === doc.pageCount - 1;
                  return `
                    <button type="button" class="thumb-item ${state.activePageIndex === idx ? 'is-active' : ''}" data-jump-page="${idx}">
                      <div class="thumb-paper">
                        <div class="thumb-line w80"></div>
                        <div class="thumb-line w60"></div>
                        <div class="thumb-line w90"></div>
                        <div class="thumb-line w70"></div>
                        ${isLast ? '<div class="thumb-sig-box"></div>' : ''}
                      </div>
                      <div class="thumb-meta">
                        <span>Page ${idx + 1}${isLast ? ' · Last' : ''}</span>
                        ${countOnPage > 0 ? `<span class="thumb-badge">${countOnPage}</span>` : ''}
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="rail-section rail-elements-section">
              <div class="rail-header">
                <span>Placed (${doc.placements.length})</span>
              </div>
              <div class="elements-list">
                ${doc.placements.length === 0 ? `<div class="rail-empty">Click any tool on the right, then click the page to place.</div>` : doc.placements.map((p) => `
                  <button type="button" class="element-row ${p.id === state.selectedPlacementId ? 'is-active' : ''}" data-select-placement="${p.id}">
                    <span class="el-row-label">${p.type === 'check' ? 'Checkmark' : p.type === 'cross' ? 'Cross' : p.type.charAt(0).toUpperCase() + p.type.slice(1)}</span>
                    <span class="el-row-meta">${p.anchor === 'last' ? 'Last p' : `P${p.pageIndex + 1}`}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          </aside>

          <!-- Center Drafting Stage -->
          <main class="editor-stage-wrap">
            ${state.armedTool ? `
              <div class="armed-bar">
                <span>Click anywhere on a page to place <strong>${state.armedTool.label}</strong></span>
                <button type="button" class="btn btn-ghost btn-xs" data-action="disarm">Cancel (Esc)</button>
              </div>
            ` : doc.needsReviewReason ? `
              <div class="review-bar">
                <span><strong>Review notice:</strong> ${doc.needsReviewReason}</span>
                <button type="button" class="btn btn-secondary btn-xs" data-action="acknowledge-review">Mark reviewed</button>
              </div>
            ` : ''}

            <div class="pdf-stage" id="pdf-stage">
              ${Array.from({ length: doc.pageCount }, (_, pageIdx) => {
                const pagePlacements = doc.placements.filter((p) => p.pageIndex === pageIdx);
                const isLast = pageIdx === doc.pageCount - 1;
                return `
                  <div class="pdf-page-wrap" data-page-wrap="${pageIdx}">
                    <div class="pdf-page-caption" style="width:${pageW}px;">
                      <span>Page ${pageIdx + 1} of ${doc.pageCount}${isLast ? ' — Execution Page' : ''}</span>
                      <span>${pagePlacements.length > 0 ? `${pagePlacements.length} placed` : ''}</span>
                    </div>
                    <div class="pdf-sheet" style="width:${pageW}px; height:${pageH}px;">
                      <div class="pdf-sheet-inner" style="transform: scale(${scale});">
                        ${renderSimulatedPageHtml(doc, pageIdx)}
                      </div>
                      <div class="pdf-overlay ${state.armedTool ? 'is-armed' : ''}" data-page-overlay="${pageIdx}">
                        ${pagePlacements.map((pl) => renderPlacementElement(pl, scale, pageW, pageH)).join('')}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            ${selectedPl ? renderContextualToolbar(selectedPl, doc) : ''}
          </main>

          <!-- Right Rail: Signature Library + Form Tools + Batch/Inspector -->
          <aside class="editor-right-rail ${state.mobilePanel === 'tools' ? 'mobile-open' : ''}">
            <div class="rail-header show-on-mobile" style="padding:12px 14px; border-bottom:1px solid var(--border);">
              <span>Signing Tools</span>
              <button type="button" class="btn btn-ghost btn-xs" data-mobile-panel="">Done</button>
            </div>

            ${isPrecision && selectedPl ? `
              <div class="rail-section inspector-card">
                <div class="rail-header"><span>Selection Inspector</span><span class="mono-cell">${selectedPl.type.toUpperCase()}</span></div>
                <div class="coord-grid">
                  <div><span class="coord-k">X</span><span class="coord-v">${Math.round(selectedPl.x * 612)}pt</span></div>
                  <div><span class="coord-k">Y</span><span class="coord-v">${Math.round(selectedPl.y * 792)}pt</span></div>
                  <div><span class="coord-k">W</span><span class="coord-v">${Math.round(selectedPl.w * 612)}pt</span></div>
                  <div><span class="coord-k">H</span><span class="coord-v">${Math.round(selectedPl.h * 792)}pt</span></div>
                </div>
                <div class="anchor-toggle-row">
                  <span class="coord-k">Batch Anchor</span>
                  <div class="segmented">
                    <button type="button" class="seg-btn ${selectedPl.anchor !== 'last' ? 'is-active' : ''}" data-set-anchor="fixed">Page ${selectedPl.pageIndex + 1}</button>
                    <button type="button" class="seg-btn ${selectedPl.anchor === 'last' ? 'is-active' : ''}" data-set-anchor="last">Last page</button>
                  </div>
                </div>
              </div>
            ` : ''}

            <div class="rail-section">
              <div class="rail-header">
                <span>Signatures</span>
                <div class="btn-group">
                  <button type="button" class="btn btn-ghost btn-xs" data-open-modal="draw">+ Draw</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-open-modal="type">Type</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-open-modal="upload">Img</button>
                </div>
              </div>
              <div class="asset-stack">
                ${sigAssets.map((a) => `
                  <button type="button" class="asset-tile ${state.armedTool?.assetId === a.id ? 'is-armed' : ''}" data-arm-asset="${a.id}">
                    <div class="asset-tile-well"><img src="${a.src}" alt="${a.label}" /></div>
                    <div class="asset-tile-foot">
                      <span class="asset-tile-name">${a.label}</span>
                      <span class="asset-tile-cta">${state.armedTool?.assetId === a.id ? 'Click page…' : 'Place'}</span>
                    </div>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="rail-section">
              <div class="rail-header"><span>Initials</span></div>
              <div class="asset-stack">
                ${initAssets.map((a) => `
                  <button type="button" class="asset-tile asset-tile-compact ${state.armedTool?.assetId === a.id ? 'is-armed' : ''}" data-arm-asset="${a.id}">
                    <div class="asset-tile-well compact"><img src="${a.src}" alt="${a.label}" /></div>
                    <div class="asset-tile-foot">
                      <span class="asset-tile-name">${a.label}</span>
                      <span class="asset-tile-cta">${state.armedTool?.assetId === a.id ? 'Click page…' : 'Place'}</span>
                    </div>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="rail-section">
              <div class="rail-header"><span>Form Fields &amp; Stamps</span></div>
              <div class="tool-grid">
                <button type="button" class="tool-btn ${state.armedTool?.type === 'date' ? 'is-armed' : ''}" data-arm-tool="date">
                  <span class="tool-ico">◷</span><span>Date</span>${isPrecision ? '<kbd class="kbd">D</kbd>' : ''}
                </button>
                <button type="button" class="tool-btn ${state.armedTool?.type === 'text' ? 'is-armed' : ''}" data-arm-tool="text">
                  <span class="tool-ico">T</span><span>Text</span>${isPrecision ? '<kbd class="kbd">T</kbd>' : ''}
                </button>
                <button type="button" class="tool-btn ${state.armedTool?.type === 'check' ? 'is-armed' : ''}" data-arm-tool="check">
                  <span class="tool-ico">✓</span><span>Check</span>${isPrecision ? '<kbd class="kbd">C</kbd>' : ''}
                </button>
                <button type="button" class="tool-btn ${state.armedTool?.type === 'cross' ? 'is-armed' : ''}" data-arm-tool="cross">
                  <span class="tool-ico">✕</span><span>Cross</span>${isPrecision ? '<kbd class="kbd">X</kbd>' : ''}
                </button>
              </div>
            </div>

            <div class="rail-section">
              <div class="rail-header"><span>Batch &amp; Presets</span></div>
              <div class="stack-btns">
                ${state.documents.length > 1 ? `
                  <button type="button" class="btn btn-secondary btn-sm full-w" data-open-batch-copy="${doc.id}" ${doc.placements.length === 0 ? 'disabled' : ''}>
                    Copy placements to all (${state.documents.length - 1})
                  </button>
                ` : ''}
                <button type="button" class="btn btn-ghost btn-sm full-w" data-open-modal="save-preset" ${doc.placements.length === 0 ? 'disabled' : ''}>
                  Save layout as reusable preset
                </button>
              </div>
            </div>

            <div class="rail-footer-note">
              <span>Library stored locally · Last backup 4d ago</span>
              <button type="button" class="link-btn" data-open-modal="local-data">Manage</button>
            </div>
          </aside>
        </div>
      `;
    }

    function renderPlacementElement(pl, scale, pageW, pageH) {
      const isSelected = pl.id === state.selectedPlacementId;
      const isEditing = pl.id === state.editingTextId && pl.type === 'text';
      const left = pl.x * pageW;
      const top = pl.y * pageH;
      const width = pl.w * pageW;
      const height = pl.h * pageH;
      const nativeW = pl.w * 612;
      const nativeH = pl.h * 792;

      let inner = '';
      if (pl.type === 'signature' || pl.type === 'initials') {
        const asset = getAsset(pl.assetId);
        inner = `<img class="placed-el-img" src="${asset.src}" alt="${pl.type}" draggable="false" />`;
      } else if (pl.type === 'check' || pl.type === 'cross') {
        inner = `<img class="placed-el-img" src="${makeCheckSvgDataUrl(pl.type, pl.ink || '#141413')}" alt="${pl.type}" draggable="false" />`;
      } else if (pl.type === 'date') {
        const text = formatDateValue(pl.value, pl.dateFormat);
        inner = `<div class="placed-text-scaler" style="width:${nativeW}px; height:${nativeH}px; font-size:${pl.fontSize || 11}px; transform:scale(${scale});">${text}</div>`;
      } else if (pl.type === 'text') {
        if (isEditing) {
          inner = `<textarea class="placed-textarea" data-inline-textarea="${pl.id}" style="width:${nativeW}px; height:${nativeH}px; font-size:${pl.fontSize || 11}px; transform:scale(${scale});">${pl.value || ''}</textarea>`;
        } else {
          inner = `<div class="placed-text-scaler" style="width:${nativeW}px; height:${nativeH}px; font-size:${pl.fontSize || 11}px; transform:scale(${scale});">${(pl.value || 'Double-click to edit').replace(/</g, '&lt;')}</div>`;
        }
      }

      return `
        <div class="placed-el ${isSelected ? 'is-selected' : ''} placed-type-${pl.type}"
             data-placement-id="${pl.id}"
             style="left:${left}px; top:${top}px; width:${width}px; height:${height}px;">
          <div class="placed-el-box">
            ${inner}
            ${isSelected && !isEditing ? `
              <button type="button" class="resize-handle nw" data-resize="nw" aria-label="Resize top left"></button>
              <button type="button" class="resize-handle ne" data-resize="ne" aria-label="Resize top right"></button>
              <button type="button" class="resize-handle se" data-resize="se" aria-label="Resize bottom right"></button>
              <button type="button" class="resize-handle sw" data-resize="sw" aria-label="Resize bottom left"></button>
            ` : ''}
          </div>
        </div>
      `;
    }

    function renderContextualToolbar(pl, doc) {
      const label = pl.type === 'check' ? 'Checkmark' : pl.type === 'cross' ? 'Cross' : pl.type.charAt(0).toUpperCase() + pl.type.slice(1);
      return `
        <div class="context-toolbar" role="toolbar" aria-label="Selected element controls">
          <span class="ctx-type-tag">${label}</span>
          <div class="ctx-sep"></div>

          ${pl.type === 'text' ? `
            <button type="button" class="ctx-btn" data-action="edit-text">Edit multiline</button>
          ` : ''}

          ${pl.type === 'date' ? `
            <input type="date" class="ctx-date-input" value="${pl.value || '2026-12-07'}" data-change-date="${pl.id}" aria-label="Choose date" />
            <button type="button" class="ctx-btn" data-action="cycle-date-format">Format</button>
          ` : ''}

          ${pl.type === 'text' || pl.type === 'date' ? `
            <label class="ctx-size-label">
              <span>Size</span>
              <input type="number" min="8" max="42" value="${pl.fontSize || 11}" class="ctx-size-input" data-change-fontsize="${pl.id}" />
            </label>
          ` : ''}

          <button type="button" class="ctx-btn ${pl.anchor === 'last' ? 'is-on' : ''}" data-toggle-anchor="${pl.id}" title="Anchor to last page when copying across variable-length batches">
            ${pl.anchor === 'last' ? 'Anchor: Last page' : `Anchor: Page ${pl.pageIndex + 1}`}
          </button>

          ${doc.pageCount > 1 ? `
            <button type="button" class="ctx-btn" data-action="stamp-all-pages">Every page</button>
          ` : ''}

          <button type="button" class="ctx-btn" data-action="duplicate-placement">Duplicate</button>
          <div class="ctx-sep"></div>
          <button type="button" class="ctx-btn ctx-danger" data-action="delete-placement">Delete</button>
        </div>
      `;
    }

    function renderModals() {
      if (!state.modal) {
        modalRoot.innerHTML = '';
        return;
      }

      let content = '';
      let wide = false;

      if (state.modal === 'draw') {
        const ds = state.drawState;
        content = `
          <div class="modal-head">
            <h2>Draw ${ds.kind}</h2>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <div class="modal-controls-row">
              <div class="segmented">
                <button type="button" class="seg-btn ${ds.kind === 'signature' ? 'is-active' : ''}" data-draw-kind="signature">Signature</button>
                <button type="button" class="seg-btn ${ds.kind === 'initials' ? 'is-active' : ''}" data-draw-kind="initials">Initials</button>
              </div>
              <div class="ink-swatches" role="group" aria-label="Ink color">
                ${INK_COLORS.map((c) => `
                  <button type="button" class="ink-swatch ${ds.ink === c.hex ? 'is-active' : ''}" data-draw-ink="${c.hex}" title="${c.label}">
                    <span style="background:${c.hex};"></span>
                  </button>
                `).join('')}
              </div>
              <div class="segmented">
                ${[[2.2, 'Fine'], [3.4, 'Medium'], [5.0, 'Bold']].map(([w, lbl]) => `
                  <button type="button" class="seg-btn ${ds.weight === w ? 'is-active' : ''}" data-draw-weight="${w}">${lbl}</button>
                `).join('')}
              </div>
            </div>
            <div class="draw-canvas-wrap">
              <canvas id="bezier-draw-canvas" class="draw-canvas" width="960" height="420"></canvas>
            </div>
            <p class="modal-hint">Smooth quadratic Bézier ink capture · Works with trackpad, mouse, touch, or stylus.</p>
          </div>
          <div class="modal-foot">
            <div class="btn-group">
              <button type="button" class="btn btn-secondary btn-sm" data-draw-undo ${ds.strokes.length === 0 ? 'disabled' : ''}>Undo stroke</button>
              <button type="button" class="btn btn-ghost btn-sm" data-draw-clear ${ds.strokes.length === 0 ? 'disabled' : ''}>Clear</button>
            </div>
            <div class="btn-group">
              <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" data-draw-save ${ds.strokes.length === 0 ? 'disabled' : ''}>Save to library</button>
            </div>
          </div>
        `;
      } else if (state.modal === 'type') {
        const ts = state.typeState;
        const fonts = [
          { id: 'SignLite Caveat', label: 'Caveat (Natural)' },
          { id: 'SignLite Homemade Apple', label: 'Homemade Apple (Script)' },
          { id: 'Georgia, serif', label: 'Editorial Italic' }
        ];
        content = `
          <div class="modal-head">
            <h2>Type ${ts.kind}</h2>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <div class="modal-controls-row">
              <div class="segmented">
                <button type="button" class="seg-btn ${ts.kind === 'signature' ? 'is-active' : ''}" data-type-kind="signature">Signature</button>
                <button type="button" class="seg-btn ${ts.kind === 'initials' ? 'is-active' : ''}" data-type-kind="initials">Initials</button>
              </div>
              <div class="ink-swatches">
                ${INK_COLORS.map((c) => `
                  <button type="button" class="ink-swatch ${ts.ink === c.hex ? 'is-active' : ''}" data-type-ink="${c.hex}" title="${c.label}">
                    <span style="background:${c.hex};"></span>
                  </button>
                `).join('')}
              </div>
            </div>
            <label class="field-label">
              <span>Full name or initials</span>
              <input type="text" class="text-input" id="type-sig-input" value="${ts.text}" placeholder="Type your name" />
            </label>
            <div class="font-card-grid">
              ${fonts.map((f) => `
                <button type="button" class="font-choice ${ts.font === f.id ? 'is-active' : ''}" data-type-font="${f.id}">
                  <span class="font-choice-sample" style="font-family:'${f.id}', cursive; color:${ts.ink}; ${f.id.includes('Georgia') ? 'font-style:italic;' : ''}">${ts.text || 'Your Name'}</span>
                  <span class="font-choice-name">${f.label}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="modal-foot">
            <span class="modal-hint">Bundled locally — zero web font requests.</span>
            <div class="btn-group">
              <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" data-type-save ${!ts.text.trim() ? 'disabled' : ''}>Save to library</button>
            </div>
          </div>
        `;
      } else if (state.modal === 'upload') {
        const us = state.uploadState;
        content = `
          <div class="modal-head">
            <h2>Upload signature image</h2>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <div class="modal-controls-row">
              <div class="segmented">
                <button type="button" class="seg-btn ${us.kind === 'signature' ? 'is-active' : ''}" data-upload-kind="signature">Signature</button>
                <button type="button" class="seg-btn ${us.kind === 'initials' ? 'is-active' : ''}" data-upload-kind="initials">Initials</button>
              </div>
              <label class="toggle-check">
                <input type="checkbox" ${us.removeBg ? 'checked' : ''} data-upload-remove-bg />
                <span>Remove white paper background</span>
              </label>
            </div>

            <div class="upload-preview-frame checker-bg">
              <canvas id="upload-bg-canvas" width="460" height="160" style="max-width:100%; height:auto; display:block; margin:0 auto;"></canvas>
            </div>

            ${us.removeBg ? `
              <label class="slider-row">
                <span>Background cutoff sensitivity</span>
                <input type="range" min="140" max="245" value="${us.threshold}" data-upload-threshold />
                <span class="mono-cell">${us.threshold}</span>
              </label>
            ` : ''}

            <p class="modal-hint">Re-encoded locally through canvas to strip EXIF metadata. Transparent PNG saved to IndexedDB.</p>
          </div>
          <div class="modal-foot">
            <span class="modal-hint">Loaded: ${us.fileName}</span>
            <div class="btn-group">
              <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" data-upload-save>Save transparent PNG</button>
            </div>
          </div>
        `;
      } else if (state.modal === 'batch-copy') {
        wide = true;
        const src = state.documents.find((d) => d.id === state.batchCopySourceId) || state.documents[0];
        const targets = state.documents.filter((d) => d.id !== src.id);
        const evaluated = targets.map((t) => ({
          doc: t,
          result: clonePlacementsForTarget(src, t, state.batchAnchorMode)
        }));
        const okCount = evaluated.filter((e) => e.result.ok).length;
        const issueCount = evaluated.length - okCount;

        content = `
          <div class="modal-head">
            <div>
              <h2>Copy placements across batch</h2>
              <p class="modal-sub">Source: <strong>${src.name}</strong> (${src.placements.length} placements across ${src.pageCount} pages)</p>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <div class="anchor-callout">
              <div>
                <div class="anchor-callout-title">Page anchoring for variable-length stacks</div>
                <div class="anchor-callout-desc">Documents in this batch range from 3 to 5 pages. Choose how final-page placements map.</div>
              </div>
              <div class="segmented">
                <button type="button" class="seg-btn ${state.batchAnchorMode === 'last' ? 'is-active' : ''}" data-batch-anchor="last">Anchor to Last Page</button>
                <button type="button" class="seg-btn ${state.batchAnchorMode === 'fixed' ? 'is-active' : ''}" data-batch-anchor="fixed">Exact Page #</button>
              </div>
            </div>

            <div class="batch-preview-list">
              ${evaluated.map(({ doc, result }) => `
                <div class="batch-preview-row">
                  <div>
                    <div class="batch-preview-name">${doc.name}</div>
                    <div class="batch-preview-meta">${doc.pageCount} pages${doc.hasDigitalSig ? ' · Existing digital signature' : ''}</div>
                  </div>
                  <div class="batch-preview-status">
                    ${result.ok
                      ? `<span class="status-pill status-success"><span class="status-dot"></span>Ready · Sig on page ${state.batchAnchorMode === 'last' ? doc.pageCount : Math.min(src.pageCount, doc.pageCount)}</span>`
                      : `<span class="status-pill status-warn"><span class="status-dot"></span>${result.reason}</span>`}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="modal-foot">
            <span class="modal-hint">${okCount} compatible${issueCount > 0 ? ` · ${issueCount} flagged for review` : ' · All documents match cleanly'}</span>
            <div class="btn-group">
              <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" data-confirm-batch-copy>Apply to ${okCount} documents</button>
            </div>
          </div>
        `;
      } else if (state.modal === 'save-preset') {
        const doc = getActiveDoc();
        content = `
          <div class="modal-head">
            <h2>Save reusable placement preset</h2>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <label class="field-label">
              <span>Preset name</span>
              <input type="text" class="text-input" id="preset-name-input" value="Monthly Commercial Lease" />
            </label>
            <p class="modal-hint">Captures ${doc.placements.length} placements (including Last-Page anchors) so you can apply this exact layout to future stacks in one click.</p>
          </div>
          <div class="modal-foot">
            <span></span>
            <div class="btn-group">
              <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" data-confirm-save-preset>Save preset</button>
            </div>
          </div>
        `;
      } else if (state.modal === 'local-data') {
        content = `
          <div class="modal-head">
            <h2>Local data &amp; backups</h2>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <div class="audit-grid">
              <div class="audit-card"><div class="audit-k">Signature Library</div><div class="audit-v">${state.assets.length} assets · 42 KB</div></div>
              <div class="audit-card"><div class="audit-k">Saved Presets</div><div class="audit-v">${state.presets.length} templates</div></div>
              <div class="audit-card"><div class="audit-k">Work Session</div><div class="audit-v">${state.documents.length} PDFs · 1.8 MB</div></div>
              <div class="audit-card"><div class="audit-k">Retention Policy</div><div class="audit-v">7-day auto-prune</div></div>
            </div>
            <div class="local-actions-stack">
              <div class="local-action-row">
                <div><strong>Export library &amp; presets backup</strong><div class="modal-hint">Downloads plain JSON with PNG bytes. Keep safe before clearing browser data.</div></div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="export-backup">Export JSON</button>
              </div>
              <div class="local-action-row">
                <div><strong>Clear document history</strong><div class="modal-hint">Removes loaded PDFs and placements. Keeps signatures and presets.</div></div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="clear-history">Clear history</button>
              </div>
              <div class="local-action-row">
                <div><strong>Clear all local data</strong><div class="modal-hint">Wipes sessions, signatures, presets, and preferences from IndexedDB.</div></div>
                <button type="button" class="btn btn-danger btn-sm" data-action="clear-all">Clear all</button>
              </div>
            </div>
          </div>
          <div class="modal-foot">
            <span class="modal-hint">No cloud sync · IndexedDB persists only in this browser profile.</span>
            <button type="button" class="btn btn-primary btn-sm" data-close-modal>Done</button>
          </div>
        `;
      } else if (state.modal === 'privacy-audit') {
        content = `
          <div class="modal-head">
            <h2>Zero-network verification</h2>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <div class="audit-grid">
              <div class="audit-card"><div class="audit-k">Network Requests (Session)</div><div class="audit-v success-txt">0 requests</div></div>
              <div class="audit-card"><div class="audit-k">Content-Security-Policy</div><div class="audit-v">connect-src 'none'</div></div>
              <div class="audit-card"><div class="audit-k">PDF Export Sanitization</div><div class="audit-v">JS &amp; Launch stripped</div></div>
              <div class="audit-card"><div class="audit-k">Offline Launch Cache</div><div class="audit-v">Public assets only</div></div>
            </div>
            <p class="modal-hint" style="margin-top:12px;">
              Open DevTools → Network while dropping, signing, and downloading a batch: the browser blocks outbound connections via HTTP CSP headers. Visible signatures are not certificate-backed PKI signatures.
            </p>
          </div>
          <div class="modal-foot">
            <span></span>
            <button type="button" class="btn btn-primary btn-sm" data-close-modal>Close</button>
          </div>
        `;
      } else if (state.modal === 'shortcuts') {
        const rows = [
          ['⌘ / Ctrl + S', 'Download current signed PDF'],
          ['⌘ / Ctrl + Shift + S', 'Download batch ZIP'],
          ['⌘ / Ctrl + Z / ⇧Z', 'Undo / Redo placement edit'],
          ['⌘ / Ctrl + D', 'Duplicate selected placement'],
          ['Arrow keys / Shift + Arrows', 'Nudge 1px / 10px'],
          ['Delete / Backspace', 'Remove selected placement'],
          ['Esc', 'Cancel armed tool / Deselect / Close dialog']
        ];
        content = `
          <div class="modal-head">
            <h2>Keyboard shortcuts</h2>
            <button type="button" class="btn btn-ghost btn-xs" data-close-modal>✕</button>
          </div>
          <div class="modal-body">
            <div class="shortcut-list">
              ${rows.map(([k, d]) => `<div class="shortcut-row"><span>${d}</span><kbd class="kbd">${k}</kbd></div>`).join('')}
            </div>
          </div>
          <div class="modal-foot">
            <span></span>
            <button type="button" class="btn btn-primary btn-sm" data-close-modal>Done</button>
          </div>
        `;
      }

      modalRoot.innerHTML = `
        <div class="modal-backdrop is-open" data-backdrop-close>
          <div class="modal-panel ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true">
            ${content}
          </div>
        </div>
      `;

      if (state.modal === 'draw') initDrawCanvas();
      if (state.modal === 'upload') renderUploadPreviewCanvas();
    }

    function initDrawCanvas() {
      const canvas = document.getElementById('bezier-draw-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      let drawing = false;
      let currentStroke = null;

      function redraw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const stroke of state.drawState.strokes) {
          if (!stroke.points.length) continue;
          ctx.strokeStyle = stroke.ink;
          ctx.lineWidth = stroke.weight * 2;
          ctx.beginPath();
          const pts = stroke.points;
          if (pts.length === 1) {
            ctx.arc(pts[0].x, pts[0].y, stroke.weight, 0, Math.PI * 2);
            ctx.fillStyle = stroke.ink;
            ctx.fill();
            continue;
          }
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length - 1; i++) {
            const midX = (pts[i].x + pts[i + 1].x) / 2;
            const midY = (pts[i].y + pts[i + 1].y) / 2;
            ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x, last.y);
          ctx.stroke();
        }
      }

      function getPt(e) {
        const rect = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) * (canvas.width / rect.width),
          y: (e.clientY - rect.top) * (canvas.height / rect.height)
        };
      }

      canvas.onpointerdown = (e) => {
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        drawing = true;
        currentStroke = { ink: state.drawState.ink, weight: state.drawState.weight, points: [getPt(e)] };
        state.drawState.strokes.push(currentStroke);
        redraw();
      };

      canvas.onpointermove = (e) => {
        if (!drawing || !currentStroke) return;
        currentStroke.points.push(getPt(e));
        redraw();
      };

      canvas.onpointerup = () => {
        if (!drawing) return;
        drawing = false;
        currentStroke = null;
        renderModals();
      };

      redraw();
    }

    function renderUploadPreviewCanvas() {
      const canvas = document.getElementById('upload-bg-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      // Simulate a slightly off-white paper photo with handwritten ink
      ctx.fillStyle = '#f3f1ea';
      ctx.fillRect(0, 0, w, h);
      // Subtle paper grain gradient
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, 'rgba(220,215,204,0.35)');
      grad.addColorStop(1, 'rgba(255,255,255,0.2)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#1d3566';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(64, 108);
      ctx.bezierCurveTo(84, 42, 114, 24, 126, 30);
      ctx.bezierCurveTo(138, 36, 104, 104, 96, 118);
      ctx.bezierCurveTo(116, 82, 148, 56, 162, 62);
      ctx.bezierCurveTo(172, 66, 152, 98, 174, 96);
      ctx.bezierCurveTo(194, 94, 212, 54, 230, 58);
      ctx.bezierCurveTo(244, 60, 224, 96, 246, 94);
      ctx.bezierCurveTo(272, 92, 294, 34, 314, 32);
      ctx.bezierCurveTo(324, 30, 300, 96, 326, 92);
      ctx.bezierCurveTo(348, 88, 368, 62, 392, 70);
      ctx.stroke();

      if (state.uploadState.removeBg) {
        const img = ctx.getImageData(0, 0, w, h);
        const d = img.data;
        const cutoff = state.uploadState.threshold;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (lum >= cutoff) {
            d[i + 3] = 0;
          } else if (lum > cutoff - 30) {
            d[i + 3] = Math.round(((cutoff - lum) / 30) * 255);
          }
        }
        ctx.putImageData(img, 0, 0);
      }
    }

    function render() {
      document.body.classList.toggle('viewport-mobile', state.viewport === 'mobile');
      renderProtoBar();
      const bodyHtml = state.view === 'dropzone'
        ? renderDropZone()
        : state.view === 'queue'
          ? renderQueue()
          : renderEditor();

      root.innerHTML = `
        <div class="app-shell">
          ${renderHeader()}
          ${bodyHtml}
        </div>
      `;
      renderModals();
      renderToasts();

      if (state.editingTextId) {
        const ta = document.querySelector(`[data-inline-textarea="${state.editingTextId}"]`);
        if (ta) {
          ta.focus();
          ta.selectionStart = ta.value.length;
        }
      }
    }

    function runSimulatedBatchDownload(count) {
      if (count === 0) return;
      state.batchProgress = { done: 0, total: count };
      render();
      let step = 0;
      const timer = setInterval(() => {
        step += 1;
        state.batchProgress = { done: step, total: count };
        render();
        if (step >= count) {
          clearInterval(timer);
          state.batchProgress = null;
          state.documents.forEach((d) => {
            if (d.placements.length > 0 && !d.needsReviewReason) d.status = 'signed';
          });
          render();
          pushToast(`Done. ${count} documents signed → signlite-batch-2026-12-07.zip`);
        }
      }, 240);
    }

    // Event delegation across prototype bar, app shell, and modals
    document.addEventListener('click', (e) => {
      const target = e.target.closest('button, [data-backdrop-close]');
      if (!target) return;

      if (target.hasAttribute('data-backdrop-close') && e.target === target) {
        state.modal = null;
        renderModals();
        return;
      }

      if (target.hasAttribute('data-close-modal')) {
        state.modal = null;
        renderModals();
        return;
      }

      if (target.hasAttribute('data-dismiss-toast')) {
        const id = target.getAttribute('data-dismiss-toast');
        state.toasts = state.toasts.filter((t) => t.id !== id);
        renderToasts();
        return;
      }

      if (target.hasAttribute('data-viewport')) {
        state.viewport = target.getAttribute('data-viewport');
        state.mobilePanel = null;
        render();
        return;
      }

      if (target.hasAttribute('data-nav-view')) {
        state.view = target.getAttribute('data-nav-view');
        state.armedTool = null;
        state.editingTextId = null;
        state.mobilePanel = null;
        render();
        return;
      }

      if (target.hasAttribute('data-open-modal')) {
        state.modal = target.getAttribute('data-open-modal');
        renderModals();
        return;
      }

      if (target.hasAttribute('data-open-batch-copy')) {
        state.batchCopySourceId = target.getAttribute('data-open-batch-copy');
        state.modal = 'batch-copy';
        renderModals();
        return;
      }

      if (target.hasAttribute('data-mobile-panel')) {
        const val = target.getAttribute('data-mobile-panel') || null;
        state.mobilePanel = state.mobilePanel === val ? null : val;
        render();
        return;
      }

      if (target.hasAttribute('data-zoom')) {
        const val = target.getAttribute('data-zoom');
        state.zoom = val === 'fit' || val === 'width' ? val : Number(val);
        render();
        return;
      }

      if (target.hasAttribute('data-filter')) {
        state.filter = target.getAttribute('data-filter');
        render();
        return;
      }

      if (target.hasAttribute('data-open-doc')) {
        state.activeDocId = target.getAttribute('data-open-doc');
        const doc = getActiveDoc();
        state.activePageIndex = doc ? doc.pageCount - 1 : 0;
        state.selectedPlacementId = doc?.placements[0]?.id || null;
        state.view = 'editor';
        state.armedTool = null;
        render();
        const wrap = document.querySelector(`[data-page-wrap="${state.activePageIndex}"]`);
        wrap?.scrollIntoView({ behavior: 'auto', block: 'start' });
        return;
      }

      if (target.hasAttribute('data-jump-page')) {
        state.activePageIndex = Number(target.getAttribute('data-jump-page'));
        state.mobilePanel = null;
        render();
        document.querySelector(`[data-page-wrap="${state.activePageIndex}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      if (target.hasAttribute('data-select-placement')) {
        const id = target.getAttribute('data-select-placement');
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === id);
        if (pl) {
          state.selectedPlacementId = pl.id;
          state.activePageIndex = pl.pageIndex;
          state.mobilePanel = null;
          render();
          document.querySelector(`[data-page-wrap="${pl.pageIndex}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }

      if (target.hasAttribute('data-arm-asset')) {
        const id = target.getAttribute('data-arm-asset');
        const asset = getAsset(id);
        state.armedTool = state.armedTool?.assetId === id ? null : { type: asset.kind, assetId: asset.id, label: asset.label };
        state.mobilePanel = null;
        render();
        return;
      }

      if (target.hasAttribute('data-arm-tool')) {
        const type = target.getAttribute('data-arm-tool');
        const labels = { date: 'Date stamp', text: 'Multiline text box', check: 'Checkmark', cross: 'Cross mark' };
        state.armedTool = state.armedTool?.type === type && !state.armedTool.assetId ? null : { type, label: labels[type] };
        state.mobilePanel = null;
        render();
        return;
      }

      if (target.hasAttribute('data-apply-preset-home') || target.hasAttribute('data-apply-preset-queue') || target.hasAttribute('data-apply-preset-selected')) {
        const presetId = target.getAttribute('data-apply-preset-home') || target.getAttribute('data-apply-preset-queue') || target.getAttribute('data-apply-preset-selected');
        const preset = state.presets.find((p) => p.id === presetId);
        if (!preset) return;
        snapshotHistory();
        const targetIds = target.hasAttribute('data-apply-preset-selected')
          ? Array.from(state.selectedDocIds)
          : state.documents.map((d) => d.id);
        let applied = 0;
        for (const doc of state.documents) {
          if (!targetIds.includes(doc.id)) continue;
          doc.placements = preset.placements.map((pl) => ({
            ...pl,
            id: 'pl-' + Math.random().toString(36).slice(2, 9),
            pageIndex: resolveEffectivePage(pl, doc.pageCount)
          }));
          doc.status = 'placed';
          applied += 1;
        }
        state.view = 'queue';
        render();
        pushToast(`Applied "${preset.name}" to ${applied} documents (last-page anchored).`);
        return;
      }

      if (target.hasAttribute('data-batch-anchor')) {
        state.batchAnchorMode = target.getAttribute('data-batch-anchor');
        renderModals();
        return;
      }

      if (target.hasAttribute('data-confirm-batch-copy')) {
        const src = state.documents.find((d) => d.id === state.batchCopySourceId) || state.documents[0];
        snapshotHistory();
        let applied = 0;
        let flagged = 0;
        for (const doc of state.documents) {
          if (doc.id === src.id) continue;
          const res = clonePlacementsForTarget(src, doc, state.batchAnchorMode);
          if (res.ok) {
            doc.placements = res.placements;
            doc.status = 'placed';
            applied += 1;
          } else {
            doc.needsReviewReason = res.reason;
            flagged += 1;
          }
        }
        state.modal = null;
        state.view = 'queue';
        render();
        pushToast(flagged > 0 ? `Copied to ${applied} documents. ${flagged} need review.` : `Copied layout to all ${applied} documents.`);
        return;
      }

      if (target.hasAttribute('data-confirm-save-preset')) {
        const doc = getActiveDoc();
        const nameInput = document.getElementById('preset-name-input');
        const name = nameInput?.value.trim() || 'Custom Preset';
        state.presets.unshift({
          id: 'preset-' + Date.now(),
          name,
          meta: `${doc.placements.length} placements · Includes ${doc.placements.filter((p) => p.anchor === 'last').length} last-page anchor(s)`,
          placements: JSON.parse(JSON.stringify(doc.placements))
        });
        state.modal = null;
        render();
        pushToast(`Saved preset "${name}" to browser library.`);
        return;
      }

      // Draw modal actions
      if (target.hasAttribute('data-draw-kind')) { state.drawState.kind = target.getAttribute('data-draw-kind'); renderModals(); return; }
      if (target.hasAttribute('data-draw-ink')) { state.drawState.ink = target.getAttribute('data-draw-ink'); renderModals(); return; }
      if (target.hasAttribute('data-draw-weight')) { state.drawState.weight = Number(target.getAttribute('data-draw-weight')); renderModals(); return; }
      if (target.hasAttribute('data-draw-undo')) { state.drawState.strokes.pop(); renderModals(); return; }
      if (target.hasAttribute('data-draw-clear')) { state.drawState.strokes = []; renderModals(); return; }
      if (target.hasAttribute('data-draw-save')) {
        const canvas = document.getElementById('bezier-draw-canvas');
        if (canvas) {
          const id = 'sig-' + Date.now();
          const inkLabel = INK_COLORS.find((c) => c.hex === state.drawState.ink)?.label || 'Ink';
          const asset = {
            id,
            kind: state.drawState.kind,
            label: `Drawn ${state.drawState.kind === 'signature' ? 'Signature' : 'Initials'} (${inkLabel})`,
            source: 'drawn',
            ink: state.drawState.ink,
            src: canvas.toDataURL('image/png')
          };
          state.assets.unshift(asset);
          if (asset.kind === 'signature') state.primaryAssetId = asset.id;
          state.drawState.strokes = [];
          state.modal = null;
          if (state.view === 'editor') state.armedTool = { type: asset.kind, assetId: asset.id, label: asset.label };
          render();
          pushToast(`${asset.kind === 'signature' ? 'Signature' : 'Initials'} saved locally.`);
        }
        return;
      }

      // Type modal actions
      if (target.hasAttribute('data-type-kind')) { state.typeState.kind = target.getAttribute('data-type-kind'); renderModals(); return; }
      if (target.hasAttribute('data-type-ink')) { state.typeState.ink = target.getAttribute('data-type-ink'); renderModals(); return; }
      if (target.hasAttribute('data-type-font')) { state.typeState.font = target.getAttribute('data-type-font'); renderModals(); return; }
      if (target.hasAttribute('data-type-save')) {
        const ts = state.typeState;
        const c = document.createElement('canvas');
        c.width = 640; c.height = 180;
        const ctx = c.getContext('2d');
        ctx.fillStyle = ts.ink;
        ctx.font = `${ts.font.includes('Georgia') ? 'italic ' : ''}84px "${ts.font}", cursive`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ts.text.trim(), 320, 95);
        const asset = {
          id: 'typed-' + Date.now(),
          kind: ts.kind,
          label: ts.text.trim(),
          source: 'typed',
          ink: ts.ink,
          src: c.toDataURL('image/png')
        };
        state.assets.unshift(asset);
        if (asset.kind === 'signature') state.primaryAssetId = asset.id;
        state.modal = null;
        if (state.view === 'editor') state.armedTool = { type: asset.kind, assetId: asset.id, label: asset.label };
        render();
        pushToast(`Saved typed ${ts.kind} "${asset.label}".`);
        return;
      }

      // Upload modal actions
      if (target.hasAttribute('data-upload-kind')) { state.uploadState.kind = target.getAttribute('data-upload-kind'); renderModals(); return; }
      if (target.hasAttribute('data-upload-save')) {
        const canvas = document.getElementById('upload-bg-canvas');
        if (canvas) {
          const asset = {
            id: 'up-' + Date.now(),
            kind: state.uploadState.kind,
            label: state.uploadState.removeBg ? 'Uploaded (Clean PNG)' : 'Uploaded Image',
            source: 'uploaded',
            ink: '#1d3566',
            src: canvas.toDataURL('image/png')
          };
          state.assets.unshift(asset);
          if (asset.kind === 'signature') state.primaryAssetId = asset.id;
          state.modal = null;
          render();
          pushToast('Saved transparent PNG to signature library.');
        }
        return;
      }

      // Anchor toggle on selected element
      if (target.hasAttribute('data-toggle-anchor') || target.hasAttribute('data-set-anchor')) {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === state.selectedPlacementId);
        if (pl) {
          snapshotHistory();
          const forced = target.getAttribute('data-set-anchor');
          pl.anchor = forced ? forced : (pl.anchor === 'last' ? 'fixed' : 'last');
          render();
          pushToast(pl.anchor === 'last' ? 'Anchored to last page for batch copies.' : `Pinned to Page ${pl.pageIndex + 1}.`);
        }
        return;
      }

      // Named actions
      const action = target.getAttribute('data-action');
      if (!action) return;

      if (action === 'demo-single') {
        state.activeDocId = 'doc-1';
        state.activePageIndex = 2;
        state.selectedPlacementId = 'pl-1';
        state.view = 'editor';
        render();
        pushToast('Opened single PDF directly in editor.');
      } else if (action === 'demo-batch') {
        state.view = 'queue';
        render();
        pushToast('Loaded 6 lease renewals into batch queue.');
      } else if (action === 'start-fresh') {
        state.hasResumableSession = false;
        render();
        pushToast('Previous session cleared.');
      } else if (action === 'cycle-primary-sig') {
        const sigs = state.assets.filter((a) => a.kind === 'signature');
        const idx = sigs.findIndex((a) => a.id === state.primaryAssetId);
        state.primaryAssetId = sigs[(idx + 1) % sigs.length].id;
        render();
      } else if (action === 'clear-selection') {
        state.selectedDocIds.clear();
        render();
      } else if (action === 'download-batch-all') {
        const count = state.documents.filter((d) => d.placements.length > 0 && !d.needsReviewReason).length;
        runSimulatedBatchDownload(count);
      } else if (action === 'download-selected') {
        const count = state.documents.filter((d) => state.selectedDocIds.has(d.id) && d.placements.length > 0 && !d.needsReviewReason).length;
        if (count === 0) pushToast('Place signatures on selected documents first (or click Apply Lease Preset).');
        else runSimulatedBatchDownload(count);
      } else if (action === 'download-single') {
        const doc = getActiveDoc();
        if (doc) {
          doc.status = 'signed';
          render();
          pushToast(`Done. Downloaded ${doc.name.replace(/\.pdf$/i, '')}-signed.pdf`);
        }
      } else if (action === 'disarm') {
        state.armedTool = null;
        render();
      } else if (action === 'acknowledge-review') {
        const doc = getActiveDoc();
        if (doc) {
          doc.needsReviewReason = null;
          render();
          pushToast('Marked reviewed — ready for export.');
        }
      } else if (action === 'edit-text') {
        state.editingTextId = state.selectedPlacementId;
        render();
      } else if (action === 'cycle-date-format') {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === state.selectedPlacementId);
        if (pl) {
          snapshotHistory();
          const idx = DATE_FORMATS.findIndex((f) => f.id === pl.dateFormat);
          pl.dateFormat = DATE_FORMATS[(idx + 1) % DATE_FORMATS.length].id;
          render();
        }
      } else if (action === 'stamp-all-pages') {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === state.selectedPlacementId);
        if (doc && pl) {
          snapshotHistory();
          let added = 0;
          for (let i = 0; i < doc.pageCount; i++) {
            if (i === pl.pageIndex) continue;
            doc.placements.push({ ...pl, id: 'pl-' + Math.random().toString(36).slice(2, 9), pageIndex: i, anchor: 'fixed' });
            added += 1;
          }
          render();
          pushToast(`Placed on ${added} other page${added === 1 ? '' : 's'}.`);
        }
      } else if (action === 'duplicate-placement') {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === state.selectedPlacementId);
        if (doc && pl) {
          snapshotHistory();
          const copy = { ...pl, id: 'pl-' + Math.random().toString(36).slice(2, 9), x: Math.min(pl.x + 0.03, 1 - pl.w), y: Math.min(pl.y + 0.03, 1 - pl.h) };
          doc.placements.push(copy);
          state.selectedPlacementId = copy.id;
          render();
        }
      } else if (action === 'delete-placement') {
        const doc = getActiveDoc();
        if (doc && state.selectedPlacementId) {
          snapshotHistory();
          doc.placements = doc.placements.filter((p) => p.id !== state.selectedPlacementId);
          state.selectedPlacementId = null;
          state.editingTextId = null;
          render();
        }
      } else if (action === 'undo') {
        if (state.history.past.length) {
          state.history.future.push(JSON.parse(JSON.stringify(state.documents)));
          state.documents = state.history.past.pop();
          render();
        }
      } else if (action === 'redo') {
        if (state.history.future.length) {
          state.history.past.push(JSON.parse(JSON.stringify(state.documents)));
          state.documents = state.history.future.pop();
          render();
        }
      } else if (action === 'export-backup') {
        state.modal = null;
        renderModals();
        pushToast('Exported signlite-library-2026-12-07.json (3 signatures, 2 presets).');
      } else if (action === 'clear-history') {
        state.hasResumableSession = false;
        state.modal = null;
        state.view = 'dropzone';
        render();
        pushToast('Document history cleared. Signature library kept.');
      } else if (action === 'clear-all') {
        state.hasResumableSession = false;
        state.modal = null;
        state.view = 'dropzone';
        render();
        pushToast('All local data cleared from browser storage.');
      }
    });

    // Inputs & checkboxes
    document.addEventListener('input', (e) => {
      const t = e.target;
      if (t.hasAttribute('data-search-input')) {
        state.search = t.value;
        render();
        const el = document.querySelector('[data-search-input]');
        el?.focus();
        el?.setSelectionRange(el.value.length, el.value.length);
      } else if (t.id === 'type-sig-input') {
        state.typeState.text = t.value;
        document.querySelectorAll('.font-choice-sample').forEach((s) => { s.textContent = t.value || 'Your Name'; });
        const saveBtn = document.querySelector('[data-type-save]');
        if (saveBtn) saveBtn.disabled = !t.value.trim();
      } else if (t.hasAttribute('data-upload-threshold')) {
        state.uploadState.threshold = Number(t.value);
        const readout = t.nextElementSibling;
        if (readout) readout.textContent = t.value;
        renderUploadPreviewCanvas();
      } else if (t.hasAttribute('data-change-fontsize')) {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === t.getAttribute('data-change-fontsize'));
        if (pl) {
          pl.fontSize = Math.max(8, Math.min(42, Number(t.value) || 11));
          render();
        }
      } else if (t.hasAttribute('data-inline-textarea')) {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === t.getAttribute('data-inline-textarea'));
        if (pl) pl.value = t.value;
      }
    });

    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.hasAttribute('data-toggle-doc')) {
        const id = t.getAttribute('data-toggle-doc');
        if (t.checked) state.selectedDocIds.add(id);
        else state.selectedDocIds.delete(id);
        render();
      } else if (t.hasAttribute('data-toggle-all')) {
        if (t.checked) state.documents.forEach((d) => state.selectedDocIds.add(d.id));
        else state.selectedDocIds.clear();
        render();
      } else if (t.hasAttribute('data-upload-remove-bg')) {
        state.uploadState.removeBg = t.checked;
        renderModals();
      } else if (t.hasAttribute('data-change-date')) {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === t.getAttribute('data-change-date'));
        if (pl && t.value) {
          snapshotHistory();
          pl.value = t.value;
          render();
        }
      }
    });

    document.addEventListener('blur', (e) => {
      if (e.target.hasAttribute && e.target.hasAttribute('data-inline-textarea')) {
        state.editingTextId = null;
        render();
      }
    }, true);

    document.addEventListener('dblclick', (e) => {
      const el = e.target.closest('[data-placement-id]');
      if (!el) return;
      const doc = getActiveDoc();
      const pl = doc?.placements.find((p) => p.id === el.getAttribute('data-placement-id'));
      if (pl && pl.type === 'text') {
        state.selectedPlacementId = pl.id;
        state.editingTextId = pl.id;
        render();
      }
    });

    // Interactive click-to-place, drag-to-move, and corner resize on PDF pages
    let dragOp = null;

    document.addEventListener('pointerdown', (e) => {
      if (state.view !== 'editor') return;
      const doc = getActiveDoc();
      if (!doc) return;

      // Resize handle
      const handle = e.target.closest('[data-resize]');
      if (handle) {
        const plEl = handle.closest('[data-placement-id]');
        const overlay = handle.closest('[data-page-overlay]');
        const pl = doc.placements.find((p) => p.id === plEl.getAttribute('data-placement-id'));
        if (!pl || !overlay) return;
        e.preventDefault();
        e.stopPropagation();
        snapshotHistory();
        const rect = overlay.getBoundingClientRect();
        dragOp = {
          mode: 'resize',
          dir: handle.getAttribute('data-resize'),
          pl,
          rect,
          startX: e.clientX,
          startY: e.clientY,
          orig: { x: pl.x, y: pl.y, w: pl.w, h: pl.h }
        };
        return;
      }

      // Move existing placement
      const plEl = e.target.closest('[data-placement-id]');
      if (plEl && !e.target.closest('textarea')) {
        const overlay = plEl.closest('[data-page-overlay]');
        const pl = doc.placements.find((p) => p.id === plEl.getAttribute('data-placement-id'));
        if (!pl || !overlay) return;
        e.stopPropagation();
        state.selectedPlacementId = pl.id;
        state.editingTextId = null;
        const rect = overlay.getBoundingClientRect();
        dragOp = {
          mode: 'move',
          pl,
          rect,
          startX: e.clientX,
          startY: e.clientY,
          orig: { x: pl.x, y: pl.y, w: pl.w, h: pl.h },
          moved: false
        };
        render();
        return;
      }

      // Click on page overlay (place armed tool or deselect)
      const overlay = e.target.closest('[data-page-overlay]');
      if (overlay && e.target === overlay) {
        const pageIndex = Number(overlay.getAttribute('data-page-overlay'));
        if (state.armedTool) {
          const rect = overlay.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          const relY = (e.clientY - rect.top) / rect.height;
          snapshotHistory();
          const tool = state.armedTool;
          const dims = tool.type === 'signature' ? { w: 0.28, h: 0.072 }
            : tool.type === 'initials' ? { w: 0.13, h: 0.055 }
            : tool.type === 'date' ? { w: 0.22, h: 0.042 }
            : tool.type === 'text' ? { w: 0.30, h: 0.075 }
            : { w: 0.032, h: 0.026 };
          const x = Math.max(0.01, Math.min(1 - dims.w - 0.01, relX - dims.w / 2));
          const y = Math.max(0.01, Math.min(1 - dims.h - 0.01, relY - dims.h / 2));
          const newPl = {
            id: 'pl-' + Math.random().toString(36).slice(2, 9),
            type: tool.type,
            assetId: tool.assetId,
            pageIndex,
            anchor: pageIndex === doc.pageCount - 1 ? 'last' : 'fixed',
            x, y, w: dims.w, h: dims.h,
            ...(tool.type === 'date' ? { value: '2026-12-07', dateFormat: 'MMM d, yyyy', fontSize: 11 } : {}),
            ...(tool.type === 'text' ? { value: 'Jordan Rivera\nManaging Partner', fontSize: 11 } : {}),
            ...(tool.type === 'check' || tool.type === 'cross' ? { symbol: tool.type, ink: '#141413' } : {})
          };
          doc.placements.push(newPl);
          doc.status = 'placed';
          state.selectedPlacementId = newPl.id;
          state.activePageIndex = pageIndex;
          state.armedTool = null;
          render();
          pushToast(`Placed on page ${pageIndex + 1}.`);
        } else {
          state.selectedPlacementId = null;
          state.editingTextId = null;
          render();
        }
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragOp) return;
      const dx = (e.clientX - dragOp.startX) / dragOp.rect.width;
      const dy = (e.clientY - dragOp.startY) / dragOp.rect.height;
      const { pl, orig } = dragOp;

      if (dragOp.mode === 'move') {
        if (!dragOp.moved && Math.hypot(e.clientX - dragOp.startX, e.clientY - dragOp.startY) > 3) {
          snapshotHistory();
          dragOp.moved = true;
        }
        pl.x = Math.max(0, Math.min(1 - orig.w, orig.x + dx));
        pl.y = Math.max(0, Math.min(1 - orig.h, orig.y + dy));
      } else {
        let nx = orig.x, ny = orig.y, nw = orig.w, nh = orig.h;
        if (dragOp.dir.includes('e')) nw = Math.max(0.025, orig.w + dx);
        if (dragOp.dir.includes('s')) nh = Math.max(0.022, orig.h + dy);
        if (dragOp.dir.includes('w')) { nw = Math.max(0.025, orig.w - dx); nx = orig.x + (orig.w - nw); }
        if (dragOp.dir.includes('n')) { nh = Math.max(0.022, orig.h - dy); ny = orig.y + (orig.h - nh); }
        pl.x = Math.max(0, Math.min(1 - nw, nx));
        pl.y = Math.max(0, Math.min(1 - nh, ny));
        pl.w = Math.min(1 - pl.x, nw);
        pl.h = Math.min(1 - pl.y, nh);
      }

      const domEl = document.querySelector(`[data-placement-id="${pl.id}"]`);
      if (domEl) {
        domEl.style.left = `${pl.x * dragOp.rect.width}px`;
        domEl.style.top = `${pl.y * dragOp.rect.height}px`;
        domEl.style.width = `${pl.w * dragOp.rect.width}px`;
        domEl.style.height = `${pl.h * dragOp.rect.height}px`;
      }
    });

    window.addEventListener('pointerup', () => {
      if (dragOp) {
        dragOp = null;
        render();
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea, select')) {
        if (e.key === 'Escape') {
          state.editingTextId = null;
          e.target.blur();
          render();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (state.modal) { state.modal = null; renderModals(); return; }
        if (state.armedTool) { state.armedTool = null; render(); return; }
        if (state.selectedPlacementId) { state.selectedPlacementId = null; render(); return; }
      }

      if (e.key === '?') {
        e.preventDefault();
        state.modal = state.modal === 'shortcuts' ? null : 'shortcuts';
        renderModals();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (state.view === 'editor') {
          const doc = getActiveDoc();
          if (doc && doc.placements.length) {
            doc.status = 'signed';
            render();
            pushToast(`Done. Downloaded ${doc.name.replace(/\.pdf$/i, '')}-signed.pdf`);
          }
        } else if (state.view === 'queue') {
          const count = state.documents.filter((d) => d.placements.length > 0 && !d.needsReviewReason).length;
          runSimulatedBatchDownload(count);
        }
        return;
      }

      if (state.view === 'editor' && state.selectedPlacementId) {
        const doc = getActiveDoc();
        const pl = doc?.placements.find((p) => p.id === state.selectedPlacementId);
        if (!pl) return;
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          snapshotHistory();
          doc.placements = doc.placements.filter((p) => p.id !== pl.id);
          state.selectedPlacementId = null;
          render();
          return;
        }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
          const step = e.shiftKey ? 0.015 : 0.002;
          if (e.key === 'ArrowLeft') pl.x = Math.max(0, pl.x - step);
          if (e.key === 'ArrowRight') pl.x = Math.min(1 - pl.w, pl.x + step);
          if (e.key === 'ArrowUp') pl.y = Math.max(0, pl.y - step);
          if (e.key === 'ArrowDown') pl.y = Math.min(1 - pl.h, pl.y + step);
          render();
        }
      }
    });

    render();
    if (state.view === 'editor') {
      const targetWrap = document.querySelector(`[data-page-wrap="${state.activePageIndex}"]`);
      targetWrap?.scrollIntoView({ behavior: 'auto', block: 'center' });
    }
  };
})();
