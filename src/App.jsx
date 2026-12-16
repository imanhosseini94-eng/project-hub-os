import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  ShoppingCart,
  Scissors,
  Bot,
  Plus,
  Search,
  Upload,
  FileSpreadsheet,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  Trash2,
  Languages,
  Send,
  HelpCircle,
  X,
  Image as ImageIcon,
  Paperclip,
  MessageSquare,
  ListTodo,
  ArrowRightLeft,
  CalendarClock,
  Filter,
  Building2,
  FileText,
  Check,
  Clock,
  Download,
  Copy,
  SlidersHorizontal,
  Table,
  Cloud,
  CloudOff,
  Loader2,
  ClipboardPaste,
  Megaphone,
  TrendingUp,
  Bell,
  Github,
  KeyRound,
  Rocket,
  FolderGit2,
  ExternalLink,
  CheckCheck,
  Terminal,
} from 'lucide-react';

// ============================================================================
// FIREBASE INITIALIZATION (SAFE FALLBACK IF CONFIG NOT INJECTED)
// ============================================================================
const firebaseConfig =
  typeof __firebase_config !== 'undefined' && __firebase_config
    ? JSON.parse(__firebase_config)
    : null;
const appId = typeof __app_id !== 'undefined' && __app_id ? __app_id : 'project-hub-os-default';

let app = null;
let auth = null;
let db = null;

if (firebaseConfig) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (e) {
    console.warn('Firebase init skipped:', e);
  }
}

// ============================================================================
// DEFAULT DATA (EMPTY BY DEFAULT SO USER DATA IS CLEAN)
// ============================================================================
const DEFAULT_USER_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQZRxSazhjUOQBCLRZi9IhEq5svRpPY8m7pQS1E0E594xdpmDiaPzJaDa_TO_VwKATFK4uDIg5SRpup/pub?output=csv';

const INITIAL_PROJECTS = [
  {
    id: 'PRJ-01',
    name: 'Meta-Agent Project Architect',
    nameFa: 'ایجنت سازنده و معماری پروژه‌ها',
    role: 'System Architect & Workflow Designer',
    goal: 'Design custom AI workspaces, define SOPs, structure Google Sheet schemas, and spin up specialized domain agents.',
    instructions:
      'Act as an Operations & AI Systems Architect. Whenever I describe a new business workflow, design its database columns, agent persona, KPIs, and automation checklist.',
    dataSources: ['Workspace Blueprints', 'Google Sheets Schemas'],
    color: 'indigo',
  },
  {
    id: 'PRJ-02',
    name: 'Corporate Procurement & Quotation Hub',
    nameFa: 'مرکز فرماندهی مدیر خرید و استعلام قیمت',
    role: 'Senior Corporate Procurement Manager (Dubai / AED)',
    goal: 'Compare vendor quotations, track live unit prices from Google Sheets, identify lowest-cost suppliers, and track order follow-ups.',
    instructions:
      'Act as a Senior Procurement Manager. Compare supplier unit prices, payment terms, and lead times. Flag price increases above 3% and draft LPOs or negotiation emails.',
    dataSources: ['Master Price List (Google Sheet)', 'Uploaded Quotations'],
    color: 'emerald',
  },
  {
    id: 'PRJ-03',
    name: 'Salon Operations & Marketing Hub',
    nameFa: 'دستیار مدیریت سالن، بازاریابی و گزارش‌گیری',
    role: 'Salon General Manager & Growth Strategist',
    goal: 'Manage daily salon checklists, inventory alerts, weekly revenue reports, and WhatsApp/Instagram client retention campaigns.',
    instructions:
      'Act as a Luxury Beauty Salon Operations & Marketing Manager in Dubai. Keep daily tasks organized, track stylist utilization, and write high-converting client promos.',
    dataSources: ['Salon Daily Logs', 'Client Retention Campaigns'],
    color: 'rose',
  },
];

// ============================================================================
// RFC-4180 CSV PARSER & NUMERIC HELPERS
// ============================================================================
function parseCSVRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c !== ''));
}

function parseNumericPrice(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const cleaned = String(val)
    .replace(/[AEDUSD€£$,\s]/gi, '')
    .replace(/[^\d.-]/g, '');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [lang, setLang] = useState('fa'); // 'fa' | 'en'
  const isFa = lang === 'fa';

  // Active top-level workspace module ('procurement' default)
  const [activeModule, setActiveModule] = useState('procurement'); // 'architect' | 'procurement' | 'salon'
  const [showGuideModal, setShowGuideModal] = useState(false);

  // GitHub Deploy & API Settings Modal State (for standalone hosting on GitHub / Vercel)
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [githubUsername, setGithubUsername] = useState(() => {
    try {
      return localStorage.getItem('project_hub_gh_user') || '';
    } catch {
      return '';
    }
  });
  const [githubRepoName, setGithubRepoName] = useState(() => {
    try {
      return localStorage.getItem('project_hub_gh_repo') || 'project-hub-os';
    } catch {
      return 'project-hub-os';
    }
  });
  const [geminiApiKey, setGeminiApiKey] = useState(() => {
    try {
      return localStorage.getItem('project_hub_gemini_key') || '';
    } catch {
      return '';
    }
  });
  const [copiedFileKey, setCopiedFileKey] = useState('');
  const [copiedAppCode, setCopiedAppCode] = useState(false);

  const handleSaveGithubInfo = (userVal, repoVal) => {
    setGithubUsername(userVal);
    setGithubRepoName(repoVal);
    try {
      localStorage.setItem('project_hub_gh_user', userVal);
      localStorage.setItem('project_hub_gh_repo', repoVal);
    } catch {
      // Ignore storage restriction
    }
  };

  const handleSaveGeminiKey = (val) => {
    setGeminiApiKey(val);
    try {
      localStorage.setItem('project_hub_gemini_key', val);
    } catch {
      // Ignore storage restriction
    }
  };

  // Firebase Cloud Sync State
  const [user, setUser] = useState(null);
  const [cloudStatus, setCloudStatus] = useState(db ? 'connecting' : 'offline');
  const [lastSavedAt, setLastSavedAt] = useState('');
  const hasLoadedInitialCloud = useRef(false);
  const hasAutoSyncedSheet = useRef(false);

  // Meta-Agent / Projects State
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [newProjName, setNewProjName] = useState('');
  const [newProjRole, setNewProjRole] = useState('');
  const [newProjGoal, setNewProjGoal] = useState('');
  const [newProjInstructions, setNewProjInstructions] = useState('');

  // Google Sheets Live Connector & Column Mapper State
  const [sheetUrl, setSheetUrl] = useState(DEFAULT_USER_SHEET_URL);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [sheetHeaders, setSheetHeaders] = useState([]);
  const [sheetRawDataRows, setSheetRawDataRows] = useState([]);
  const [tableViewMode, setTableViewMode] = useState('standard'); // 'standard' | 'raw'
  const [showColumnMapper, setShowColumnMapper] = useState(false);
  const [colMap, setColMap] = useState({
    sku: -1,
    name: -1,
    category: -1,
    price: -1,
    unit: -1,
    supplier: -1,
  });

  // Bulk Paste & Manual Add Item Modal State
  const [showBulkPasteModal, setShowBulkPasteModal] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState('');
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [manualItem, setManualItem] = useState({
    sku: '',
    name: '',
    category: 'General',
    price: '',
    unit: 'Unit',
    supplier: '',
  });

  // Procurement State (Zero mock items)
  const [items, setItems] = useState([]);
  const [procurementSubTab, setProcurementSubTab] = useState('prices'); // 'prices' | 'quotes' | 'suppliers' | 'tasks' | 'reports'
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [supplierFilter, setSupplierFilter] = useState('All');

  // Quotation Parser / AI Upload State (Text + Image/PDF/CSV File Upload + Manual Rematch)
  const [quoteInputText, setQuoteInputText] = useState('');
  const [quoteFile, setQuoteFile] = useState(null);
  const [quoteParseMessage, setQuoteParseMessage] = useState('');
  const [isParsingAiQuote, setIsParsingAiQuote] = useState(false);
  const [parsedQuoteDraft, setParsedQuoteDraft] = useState(null);

  // Selected supplier for LPO / Email draft in Comparison Matrix
  const [selectedLpoSupplier, setSelectedLpoSupplier] = useState('');
  const [lpoDraftText, setLpoDraftText] = useState('');

  // Procurement Tasks & Follow-Up Reminders State
  const [procTasks, setProcTasks] = useState([]);
  const [newProcTaskTitle, setNewProcTaskTitle] = useState('');
  const [newProcTaskSupplier, setNewProcTaskSupplier] = useState('');
  const [newProcTaskDue, setNewProcTaskDue] = useState('Tomorrow 10:00 AM');
  const [procTaskFilter, setProcTaskFilter] = useState('All');

  // Multi-turn Procurement AI Agent Chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const chatEndRef = useRef(null);

  // Salon State
  const [reminders, setReminders] = useState([]);
  const [newReminderTitle, setNewReminderTitle] = useState('');
  const [newReminderTime, setNewReminderTime] = useState('Today 6:00 PM');
  const [salonReports, setSalonReports] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignOffer, setCampaignOffer] = useState('');
  const [generatedCampaignCopy, setGeneratedCampaignCopy] = useState('');

  // ==========================================================================
  // FIREBASE AUTH & REAL-TIME CLOUD SYNC
  // ==========================================================================
  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.warn('Auth fallback:', err);
        setCloudStatus('offline');
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!db || !user) return;
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'workspace', 'main');
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        hasLoadedInitialCloud.current = true;
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.items)) setItems(data.items);
          if (Array.isArray(data.projects) && data.projects.length > 0) {
            setProjects(data.projects);
          }
          if (Array.isArray(data.reminders)) {
            setReminders(data.reminders);
          }
          if (Array.isArray(data.procTasks)) {
            setProcTasks(data.procTasks);
          }
          if (Array.isArray(data.salonReports)) setSalonReports(data.salonReports);
          if (Array.isArray(data.campaigns)) setCampaigns(data.campaigns);
          if (typeof data.sheetUrl === 'string' && data.sheetUrl.trim()) {
            setSheetUrl(data.sheetUrl);
          }
        }
        setCloudStatus('synced');
        setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      },
      () => {
        setCloudStatus('offline');
      }
    );

    return () => unsub();
  }, [user]);

  // Auto-save state changes to Firestore whenever data updates
  useEffect(() => {
    if (!db || !user || !hasLoadedInitialCloud.current) return;

    setCloudStatus('saving');
    const timer = setTimeout(async () => {
      try {
        const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'workspace', 'main');
        await setDoc(
          docRef,
          {
            items,
            projects,
            reminders,
            procTasks,
            salonReports,
            campaigns,
            sheetUrl,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        setCloudStatus('synced');
        setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      } catch {
        setCloudStatus('offline');
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [user, items, projects, reminders, procTasks, salonReports, campaigns, sheetUrl]);

  // ==========================================================================
  // GOOGLE SHEET CSV PARSING & COLUMN MAPPING
  // ==========================================================================
  const detectColumnMapping = (headers, sampleRows) => {
    const lowerHeaders = headers.map((h) => String(h || '').toLowerCase().trim());

    const findIdx = (patterns) =>
      lowerHeaders.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

    let skuIdx = findIdx(['sku', 'code', 'item code', 'part no', 'کد', 'شناسه']);
    let nameIdx = findIdx([
      'item name',
      'product name',
      'description',
      'item',
      'product',
      'material',
      'title',
      'name',
      'شرح',
      'نام کالا',
      'کالا',
    ]);
    let catIdx = findIdx(['category', 'group', 'type', 'department', 'دسته', 'گروه']);
    let priceIdx = findIdx([
      'unit price',
      'best price',
      'price',
      'rate',
      'cost',
      'aed',
      'usd',
      'amount',
      'قیمت',
      'فی',
    ]);
    let unitIdx = findIdx(['unit', 'uom', 'pack', 'packaging', 'واحد']);
    let supIdx = findIdx(['supplier', 'vendor', 'company', 'brand', 'تامین', 'فروشنده']);

    // Heuristic fallback if headers weren't matched explicitly
    if (nameIdx === -1 && headers.length > 0) {
      nameIdx = skuIdx === 0 && headers.length > 1 ? 1 : 0;
    }
    if (priceIdx === -1 && sampleRows.length > 0) {
      for (let c = 0; c < headers.length; c++) {
        if (c === skuIdx || c === nameIdx) continue;
        const numericHits = sampleRows
          .slice(0, 8)
          .filter((r) => parseNumericPrice(r[c]) > 0).length;
        if (numericHits >= Math.min(2, sampleRows.length)) {
          priceIdx = c;
          break;
        }
      }
    }

    return {
      sku: skuIdx,
      name: nameIdx,
      category: catIdx,
      price: priceIdx,
      unit: unitIdx,
      supplier: supIdx,
    };
  };

  const applyMappingToSheetRows = (headers, dataRows, mapping) => {
    const mappedItems = dataRows
      .map((cols, idx) => {
        const rawName =
          mapping.name >= 0 && cols[mapping.name]
            ? cols[mapping.name]
            : cols.find((c, cIdx) => cIdx !== mapping.price && c && c.length > 1) || '';
        if (!rawName) return null;

        const rawSku =
          mapping.sku >= 0 && cols[mapping.sku]
            ? cols[mapping.sku]
            : `SKU-${String(idx + 1).padStart(3, '0')}`;
        const rawCat =
          mapping.category >= 0 && cols[mapping.category] ? cols[mapping.category] : 'General';
        const priceVal = mapping.price >= 0 ? parseNumericPrice(cols[mapping.price]) : 0;
        const rawUnit = mapping.unit >= 0 && cols[mapping.unit] ? cols[mapping.unit] : 'Unit';
        const rawSup =
          mapping.supplier >= 0 && cols[mapping.supplier] ? cols[mapping.supplier] : 'Sheet Vendor';

        return {
          id: `SH-${idx + 1}`,
          sku: rawSku,
          name: rawName,
          nameFa: rawName,
          category: rawCat,
          bestPrice: priceVal,
          lastPrice: priceVal,
          currency: 'AED',
          unit: rawUnit,
          bestSupplier: rawSup,
          leadTimeDays: 2,
          rawRow: cols,
          quotes:
            priceVal > 0
              ? [
                  {
                    supplier: rawSup,
                    price: priceVal,
                    leadTimeDays: 2,
                    paymentTerms: 'Net 30',
                    date: new Date().toISOString().slice(0, 10),
                  },
                ]
              : [],
        };
      })
      .filter(Boolean);

    setItems(mappedItems);
    return mappedItems.length;
  };

  const handleSyncGoogleSheet = async (overrideUrl) => {
    const targetUrl = (typeof overrideUrl === 'string' ? overrideUrl : sheetUrl).trim();
    if (!targetUrl) {
      setSyncStatus(
        isFa ? 'لطفاً لینک CSV منتشرشده گوگل شیت را وارد کنید.' : 'Please enter a published CSV URL.'
      );
      return;
    }

    setIsSyncing(true);
    setSyncStatus('');
    try {
      const res = await fetch(targetUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const csvText = await res.text();
      const allRows = parseCSVRows(csvText);

      if (allRows.length < 2) {
        throw new Error('Sheet appears empty');
      }

      // Find header row in first 8 rows (handles title banners above table)
      let headerRowIndex = 0;
      let maxNonEmpty = 0;
      for (let r = 0; r < Math.min(8, allRows.length); r++) {
        const nonEmpty = allRows[r].filter((c) => c !== '').length;
        if (nonEmpty > maxNonEmpty) {
          maxNonEmpty = nonEmpty;
          headerRowIndex = r;
        }
      }

      const headers = allRows[headerRowIndex].map((h, i) => h || `Column ${i + 1}`);
      const dataRows = allRows.slice(headerRowIndex + 1);
      const detectedMap = detectColumnMapping(headers, dataRows);

      setSheetHeaders(headers);
      setSheetRawDataRows(dataRows);
      setColMap(detectedMap);

      const count = applyMappingToSheetRows(headers, dataRows, detectedMap);
      setSyncStatus(
        isFa
          ? `${count} ردیف از گوگل شیت با موفقیت بارگذاری شد.`
          : `Successfully synced ${count} items from Google Sheet.`
      );
    } catch (err) {
      setSyncStatus(
        isFa
          ? `خطا در خواندن شیت (${err.message}). مطمئن شوید شیت Publish to web (CSV) شده است.`
          : `Could not fetch CSV (${err.message}). Ensure the sheet is Published to web as CSV.`
      );
    } finally {
      setIsSyncing(false);
    }
  };

  // Auto-sync the user's prefilled sheet on first mount if list is empty
  useEffect(() => {
    if (!hasAutoSyncedSheet.current && sheetUrl && items.length === 0) {
      hasAutoSyncedSheet.current = true;
      handleSyncGoogleSheet(sheetUrl);
    }
  }, []);

  const handleUpdateColumnMapping = (field, colIdx) => {
    const updated = { ...colMap, [field]: Number(colIdx) };
    setColMap(updated);
    if (sheetHeaders.length > 0 && sheetRawDataRows.length > 0) {
      applyMappingToSheetRows(sheetHeaders, sheetRawDataRows, updated);
    }
  };

  // ==========================================================================
  // DERIVED FILTERS & SUPPLIER SUMMARY
  // ==========================================================================
  const categories = useMemo(() => {
    const dynamic = items.map((i) => i.category).filter(Boolean);
    return ['All', ...Array.from(new Set(dynamic))];
  }, [items]);

  const allSuppliersList = useMemo(() => {
    const set = new Set();
    items.forEach((it) => {
      if (it.bestSupplier) set.add(it.bestSupplier);
      (it.quotes || []).forEach((q) => {
        if (q.supplier) set.add(q.supplier);
      });
    });
    return ['All', ...Array.from(set)];
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const rawMatch =
        Array.isArray(item.rawRow) &&
        item.rawRow.some((cell) => String(cell || '').toLowerCase().includes(q));
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.nameFa && item.nameFa.toLowerCase().includes(q)) ||
        item.sku.toLowerCase().includes(q) ||
        item.bestSupplier.toLowerCase().includes(q) ||
        (item.quotes || []).some((qt) => qt.supplier.toLowerCase().includes(q)) ||
        item.category.toLowerCase().includes(q) ||
        rawMatch;
      const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesSupplier =
        supplierFilter === 'All' ||
        item.bestSupplier === supplierFilter ||
        (item.quotes || []).some((qt) => qt.supplier === supplierFilter);
      return matchesQuery && matchesCategory && matchesSupplier;
    });
  }, [items, searchQuery, categoryFilter, supplierFilter]);

  const supplierSummary = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const quotes =
        item.quotes && item.quotes.length > 0
          ? item.quotes
          : item.bestSupplier
          ? [{ supplier: item.bestSupplier, price: item.bestPrice, leadTimeDays: item.leadTimeDays || 2, paymentTerms: 'Net 30' }]
          : [];

      quotes.forEach((q) => {
        if (!q.supplier) return;
        if (!map.has(q.supplier)) {
          map.set(q.supplier, {
            supplier: q.supplier,
            itemCount: 0,
            totalQuotedValue: 0,
            avgLeadTime: 0,
            paymentTerms: q.paymentTerms || 'Net 30',
            items: [],
          });
        }
        const entry = map.get(q.supplier);
        entry.itemCount += 1;
        entry.totalQuotedValue += Number(q.price) || 0;
        entry.avgLeadTime += Number(q.leadTimeDays) || 2;
        entry.items.push({
          sku: item.sku,
          name: item.name,
          unit: item.unit,
          price: Number(q.price) || 0,
          isBest: item.bestSupplier === q.supplier,
        });
      });
    });

    return Array.from(map.values()).map((s) => ({
      ...s,
      avgLeadTime: s.itemCount > 0 ? (s.avgLeadTime / s.itemCount).toFixed(1) : '2.0',
    }));
  }, [items]);

  const handleClearAllItems = () => {
    setItems([]);
    setSheetHeaders([]);
    setSheetRawDataRows([]);
    setParsedQuoteDraft(null);
    setLpoDraftText('');
    setSupplierFilter('All');
    setSyncStatus(
      isFa ? 'تمام آیتم‌ها پاک شدند (لیست خالی است)' : 'All items cleared (Database is empty)'
    );
  };

  // ==========================================================================
  // HANDLERS: BULK PASTE & MANUAL ADD ITEM
  // ==========================================================================
  const handleBulkPasteImport = () => {
    if (!bulkPasteText.trim()) return;
    const lines = bulkPasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed = lines
      .map((line, idx) => {
        const cols = line.includes('\t') ? line.split('\t') : line.split(',');
        if (cols.length < 2) return null;
        const name = cols[0]?.trim();
        const price = parseNumericPrice(cols[1]);
        const unit = cols[2]?.trim() || 'Unit';
        const supplier = cols[3]?.trim() || 'Direct Vendor';
        const category = cols[4]?.trim() || 'General';
        if (!name) return null;
        return {
          id: `PASTE-${Date.now()}-${idx}`,
          sku: `SKU-${Math.floor(100 + Math.random() * 899)}`,
          name,
          nameFa: name,
          category,
          bestPrice: price,
          lastPrice: price,
          currency: 'AED',
          unit,
          bestSupplier: supplier,
          leadTimeDays: 2,
          quotes:
            price > 0
              ? [
                  {
                    supplier,
                    price,
                    leadTimeDays: 2,
                    paymentTerms: 'Net 30',
                    date: new Date().toISOString().slice(0, 10),
                  },
                ]
              : [],
        };
      })
      .filter(Boolean);

    if (parsed.length > 0) {
      setItems((prev) => [...parsed, ...prev]);
      setBulkPasteText('');
      setShowBulkPasteModal(false);
    }
  };

  const handleAddManualItem = (e) => {
    e.preventDefault();
    if (!manualItem.name.trim()) return;
    const price = parseNumericPrice(manualItem.price);
    const sup = manualItem.supplier.trim() || 'Direct Vendor';
    const created = {
      id: `MAN-${Date.now()}`,
      sku: manualItem.sku.trim() || `SKU-${Math.floor(100 + Math.random() * 899)}`,
      name: manualItem.name.trim(),
      nameFa: manualItem.name.trim(),
      category: manualItem.category.trim() || 'General',
      bestPrice: price,
      lastPrice: price,
      currency: 'AED',
      unit: manualItem.unit.trim() || 'Unit',
      bestSupplier: sup,
      leadTimeDays: 2,
      quotes:
        price > 0
          ? [
              {
                supplier: sup,
                price,
                leadTimeDays: 2,
                paymentTerms: 'Net 30',
                date: new Date().toISOString().slice(0, 10),
              },
            ]
          : [],
    };
    setItems((prev) => [created, ...prev]);
    setManualItem({ sku: '', name: '', category: 'General', price: '', unit: 'Unit', supplier: '' });
    setShowAddItemForm(false);
  };

  // ==========================================================================
  // HANDLERS: QUOTATION FILE UPLOAD, AI MATCHING & MANUAL ITEM OVERRIDE
  // ==========================================================================
  const handleQuoteFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isTextLike =
      file.type.startsWith('text/') ||
      file.name.endsWith('.csv') ||
      file.name.endsWith('.txt') ||
      file.name.endsWith('.tsv');

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (isTextLike) {
        setQuoteFile({
          name: file.name,
          mimeType: file.type || 'text/plain',
          base64: null,
          textContent: result,
        });
        setQuoteInputText((prev) => (prev ? `${prev}\n\n${result}` : result));
      } else {
        const base64Data = result.includes(',') ? result.split(',')[1] : result;
        setQuoteFile({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64: base64Data,
          textContent: null,
        });
      }
    };

    if (isTextLike) {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
  };

  const findBestMatchingMasterItem = (extractedName, extractedSku, suggestedItemId) => {
    if (suggestedItemId) {
      const exactById = items.find((it) => it.id === suggestedItemId);
      if (exactById) return exactById.id;
    }
    const cleanSku = String(extractedSku || '').trim().toLowerCase();
    if (cleanSku) {
      const bySku = items.find((it) => it.sku.toLowerCase() === cleanSku);
      if (bySku) return bySku.id;
    }
    const cleanName = String(extractedName || '').trim().toLowerCase();
    if (!cleanName) return '__NEW__';

    const substringHit = items.find(
      (it) =>
        it.name.toLowerCase() === cleanName ||
        it.name.toLowerCase().includes(cleanName) ||
        cleanName.includes(it.name.toLowerCase())
    );
    if (substringHit) return substringHit.id;

    const qTokens = cleanName.split(/[\s\-_/.,()]+/).filter((t) => t.length > 2);
    let bestId = '__NEW__';
    let bestScore = 0;
    items.forEach((it) => {
      const iTokens = it.name.toLowerCase().split(/[\s\-_/.,()]+/).filter((t) => t.length > 2);
      const overlap = qTokens.filter((t) => iTokens.includes(t)).length;
      const score = overlap / Math.max(1, Math.min(qTokens.length, iTokens.length));
      if (score >= 0.5 && score > bestScore) {
        bestScore = score;
        bestId = it.id;
      }
    });
    return bestId;
  };

  const prepareDraftForReview = (supplierName, paymentTerms, leadTimeDays, extractedItems) => {
    const rows = extractedItems
      .map((ext, idx) => {
        const price = parseNumericPrice(ext.unitPrice);
        if (price <= 0 && !ext.name) return null;
        const matchedItemId = findBestMatchingMasterItem(ext.name, ext.sku, ext.matchedItemId);
        return {
          rowId: `QROW-${Date.now()}-${idx}`,
          extractedName: (ext.name || '').trim() || `Quoted Item #${idx + 1}`,
          extractedSku: (ext.sku || '').trim(),
          unit: (ext.unit || 'Unit').trim(),
          newPrice: price,
          matchedItemId,
        };
      })
      .filter(Boolean);

    setParsedQuoteDraft({
      supplier: supplierName || 'Vendor Quote',
      paymentTerms: paymentTerms || 'Net 30',
      leadTimeDays: Number(leadTimeDays) || 2,
      rows,
    });

    setQuoteParseMessage(
      isFa
        ? `${rows.length} آیتم شناسایی و با لیست فعلی تطبیق داده شد. در جدول سمت راست می‌توانید هر مورد را بررسی یا دستی تغییر دهید و سپس ذخیره کنید.`
        : `Extracted ${rows.length} item(s) and matched against your master list. Review or manually reassign any item on the right, then click "Save & Apply to Master Price List".`
    );
  };

  const handleManualRematchRow = (rowId, newMatchedItemId) => {
    setParsedQuoteDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        rows: prev.rows.map((r) =>
          r.rowId === rowId ? { ...r, matchedItemId: newMatchedItemId } : r
        ),
      };
    });
  };

  const handleCommitQuoteDraftToMaster = () => {
    if (!parsedQuoteDraft || parsedQuoteDraft.rows.length === 0) return;

    const { supplier, paymentTerms, leadTimeDays, rows } = parsedQuoteDraft;
    const nextItems = items.map((it) => ({ ...it, quotes: [...(it.quotes || [])] }));

    rows.forEach((row, idx) => {
      const price = parseNumericPrice(row.newPrice);
      if (price <= 0) return;

      const newQuote = {
        supplier,
        price,
        leadTimeDays: leadTimeDays || 2,
        paymentTerms: paymentTerms || 'Net 30',
        date: new Date().toISOString().slice(0, 10),
      };

      const targetIdx =
        row.matchedItemId && row.matchedItemId !== '__NEW__'
          ? nextItems.findIndex((it) => it.id === row.matchedItemId)
          : -1;

      if (targetIdx >= 0) {
        const target = nextItems[targetIdx];
        const prevBest = target.bestPrice;
        target.lastPrice = prevBest > 0 ? prevBest : price;
        target.quotes = [...target.quotes.filter((q) => q.supplier !== supplier), newQuote];
        const positiveQuotes = target.quotes.filter((q) => q.price > 0);
        const best =
          positiveQuotes.length > 0
            ? positiveQuotes.reduce((acc, q) => (q.price < acc.price ? q : acc), positiveQuotes[0])
            : target.quotes[0];
        target.bestPrice = best.price;
        target.bestSupplier = best.supplier;
        target.leadTimeDays = best.leadTimeDays;
      } else {
        const generatedSku = row.extractedSku || `SKU-${Math.floor(100 + Math.random() * 899)}`;
        nextItems.unshift({
          id: `ITM-${Date.now().toString().slice(-4)}-${idx}`,
          sku: generatedSku,
          name: row.extractedName,
          nameFa: row.extractedName,
          category: 'General',
          bestPrice: price,
          lastPrice: price,
          currency: 'AED',
          unit: row.unit || 'Unit',
          bestSupplier: supplier,
          leadTimeDays: leadTimeDays || 2,
          quotes: [newQuote],
        });
      }
    });

    setItems(nextItems);
    setQuoteParseMessage(
      isFa
        ? `تغییرات کوئوتیشن «${supplier}» با موفقیت در لیست قیمت اصلی و کلود ذخیره شد!`
        : `Quotation from "${supplier}" applied to Master Price List and saved to Cloud!`
    );
  };

  const handleParseQuotationsWithAI = async () => {
    if (!quoteInputText.trim() && !quoteFile) return;
    setIsParsingAiQuote(true);
    setQuoteParseMessage('');

    try {
      const catalogContext = items
        .slice(0, 150)
        .map((it) => `ID:${it.id} | SKU:${it.sku} | Name:${it.name} | BestPrice:${it.bestPrice}`)
        .join('\n');

      const userParts = [
        {
          text: `You are a procurement quotation parser. Extract supplierName, paymentTerms, leadTimeDays (number), and all line items (name, sku, unit, unitPrice as number).
Also match each extracted item to the closest existing item ID from our Master Catalog below if it represents the same product (even if wording differs slightly). If no match exists, leave matchedItemId empty.

Master Catalog:
${catalogContext || '(Catalog currently empty)'}

${quoteInputText.trim() ? `Quotation Text:\n${quoteInputText}` : 'Parse the attached quotation document/image.'}`,
        },
      ];

      if (quoteFile && quoteFile.base64) {
        userParts.push({
          inlineData: {
            mimeType: quoteFile.mimeType,
            data: quoteFile.base64,
          },
        });
      }

      const apiKey = geminiApiKey.trim();
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
      const payload = {
        contents: [{ role: 'user', parts: userParts }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              supplierName: { type: 'STRING' },
              paymentTerms: { type: 'STRING' },
              leadTimeDays: { type: 'NUMBER' },
              items: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    name: { type: 'STRING' },
                    sku: { type: 'STRING' },
                    unit: { type: 'STRING' },
                    unitPrice: { type: 'NUMBER' },
                    matchedItemId: { type: 'STRING' },
                  },
                },
              },
            },
          },
        },
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const result = await response.json();
        const jsonText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (jsonText) {
          const parsed = JSON.parse(jsonText);
          if (Array.isArray(parsed.items) && parsed.items.length > 0) {
            prepareDraftForReview(
              parsed.supplierName || quoteFile?.name || 'Vendor Quote',
              parsed.paymentTerms || 'Net 30',
              parsed.leadTimeDays || 2,
              parsed.items
            );
            setIsParsingAiQuote(false);
            return;
          }
        }
      }
    } catch {
      // Fall through to deterministic parser below
    }

    const lines = quoteInputText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let currentSupplier = quoteFile?.name?.replace(/\.[^.]+$/, '') || 'New Vendor Quote';
    let currentTerms = 'Net 30';
    let currentLead = 2;
    const extracted = [];

    for (const line of lines) {
      if (/^supplier\s*:/i.test(line)) {
        currentSupplier = line.replace(/^supplier\s*:/i, '').trim() || currentSupplier;
        continue;
      }
      if (/^payment\s*terms\s*:/i.test(line)) {
        currentTerms = line.replace(/^payment\s*terms\s*:/i, '').trim() || currentTerms;
        continue;
      }
      if (/^lead\s*time\s*:/i.test(line)) {
        const num = parseInt(line.replace(/[^\d]/g, ''), 10);
        if (!Number.isNaN(num)) currentLead = num;
        continue;
      }

      if (/item\s*:/i.test(line) || /price\s*:/i.test(line)) {
        const parts = line.split('|').map((p) => p.trim());
        let name = '';
        let sku = '';
        let price = NaN;
        parts.forEach((p) => {
          if (/^item\s*:/i.test(p)) name = p.replace(/^item\s*:/i, '').trim();
          else if (/^sku\s*:/i.test(p)) sku = p.replace(/^sku\s*:/i, '').trim();
          else if (/^price\s*:/i.test(p)) {
            price = parseNumericPrice(p.replace(/^price\s*:/i, ''));
          }
        });
        if (!Number.isNaN(price) && price > 0) {
          extracted.push({ name, sku, unit: 'Unit', unitPrice: price });
        }
      } else {
        const match = line.match(
          /^(.+?)[\t,\-–:]+\s*(?:AED|USD|\$)?\s*(\d+(?:[.,]\d+)?)\s*(?:AED|USD)?$/i
        );
        if (match) {
          const price = parseNumericPrice(match[2]);
          if (price > 0) {
            extracted.push({ name: match[1].trim(), sku: '', unit: 'Unit', unitPrice: price });
          }
        }
      }
    }

    prepareDraftForReview(currentSupplier, currentTerms, currentLead, extracted);
    setIsParsingAiQuote(false);
  };

  // ==========================================================================
  // HANDLERS: SUPPLIER LPO GENERATOR
  // ==========================================================================
  const handleGenerateLpo = (supObj) => {
    setSelectedLpoSupplier(supObj.supplier);
    const lines = supObj.items
      .map(
        (it, idx) =>
          `${idx + 1}. [${it.sku}] ${it.name} — Unit Price: ${it.price.toFixed(2)} AED (${it.unit})`
      )
      .join('\n');

    const draft = isFa
      ? `موضوع: صدور سفارش خرید (LPO) - ${supObj.supplier}\n\nبا سلام و احترام،\nلطفاً اقلام زیر را مطابق پیش‌فاکتور تاییدشده با شرایط پرداخت (${supObj.paymentTerms}) و زمان تحویل ${supObj.avgLeadTime} روز کاری آماده ارسال نمایید:\n\n${lines}\n\nبا تشکر،\nمدیریت خرید`
      : `Subject: Local Purchase Order (LPO) Confirmation - ${supObj.supplier}\n\nDear ${supObj.supplier} Sales Team,\n\nPlease proceed with processing our purchase order for the following approved items under payment terms (${supObj.paymentTerms}) and estimated delivery of ${supObj.avgLeadTime} days:\n\n${lines}\n\nKindly share the official tax invoice and delivery schedule.\n\nBest regards,\nProcurement Manager`;

    setLpoDraftText(draft);
  };

  // ==========================================================================
  // HANDLERS: PROCUREMENT TASKS & FOLLOW-UP REMINDERS
  // ==========================================================================
  const handleAddProcTask = (e) => {
    e.preventDefault();
    if (!newProcTaskTitle.trim()) return;
    setProcTasks((prev) => [
      {
        id: `PTASK-${Date.now()}`,
        title: newProcTaskTitle.trim(),
        supplier: newProcTaskSupplier.trim() || 'General',
        due: newProcTaskDue.trim() || 'Today',
        status: 'Pending',
        followUpCount: 0,
        createdAt: new Date().toLocaleDateString(),
      },
      ...prev,
    ]);
    setNewProcTaskTitle('');
    setNewProcTaskSupplier('');
  };

  const cycleProcTaskStatus = (id) => {
    setProcTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextStatus =
          t.status === 'Pending'
            ? 'Following Up'
            : t.status === 'Following Up'
            ? 'Done'
            : 'Pending';
        return {
          ...t,
          status: nextStatus,
          followUpCount: nextStatus === 'Following Up' ? (t.followUpCount || 0) + 1 : t.followUpCount,
        };
      })
    );
  };

  const deleteProcTask = (id) => {
    setProcTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const filteredProcTasks = useMemo(() => {
    if (procTaskFilter === 'All') return procTasks;
    return procTasks.filter((t) => t.status === procTaskFilter);
  }, [procTasks, procTaskFilter]);

  // ==========================================================================
  // HANDLERS: CONVERSATIONAL PROCUREMENT AI AGENT CHAT
  // ==========================================================================
  const handleSendAgentChat = async (customText) => {
    const query = (typeof customText === 'string' ? customText : chatInput).trim();
    if (!query) return;

    const userMsg = { id: `MSG-${Date.now()}`, role: 'user', text: query };
    setChatMessages((prev) => [...prev, userMsg]);
    if (typeof customText !== 'string') setChatInput('');
    setIsGeneratingAi(true);

    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);

    try {
      const compactContext = items
        .slice(0, 120)
        .map(
          (i) =>
            `${i.sku} | ${i.name} | Cat:${i.category} | Best:${i.bestPrice} ${i.currency}/${i.unit} | Supplier:${i.bestSupplier} | AllQuotes:${(
              i.quotes || []
            )
              .map((q) => `${q.supplier}:${q.price}`)
              .join(',')}`
        )
        .join('\n');

      const tasksContext = procTasks
        .map((t) => `[${t.status}] ${t.title} (Supplier: ${t.supplier}, Due: ${t.due})`)
        .join('\n');

      const historyTurns = chatMessages.slice(-6).map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      }));

      const apiKey = geminiApiKey.trim();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: `You are an autonomous Corporate Procurement AI Agent in Dubai (AED).
You have full access to the user's Master Price List, Suppliers, and Follow-Up Task Reminders.
Capabilities:
1. Find all items from a specific supplier or compare prices across suppliers.
2. When the user says they want to order something, follow up with a vendor, or set a reminder/task, include a JSON action block at the very end in this exact format so the UI auto-adds it to their Follow-Up Reminders:
<ACTION>{"type":"ADD_TASK","title":"Order 50 boxes A4 Paper","supplier":"Al Noor","due":"Tomorrow 10:00 AM"}</ACTION>
3. When the user asks to filter the price table by a supplier, you may also include:
<ACTION>{"type":"FILTER_SUPPLIER","supplier":"Supplier Name"}</ACTION>
Respond clearly in ${isFa ? 'Persian (Farsi)' : 'English'} with structured bullet points or tables.`,
              },
            ],
          },
          contents: [
            ...historyTurns,
            {
              role: 'user',
              parts: [
                {
                  text: `Master Price List (${items.length} items):\n${
                    compactContext || '(Empty)'
                  }\n\nCurrent Follow-Up Tasks:\n${tasksContext || '(None)'}\n\nUser Message: ${query}`,
                },
              ],
            },
          ],
        }),
      });

      if (response.ok) {
        const data = await response.json();
        let replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const actionMatch = replyText.match(/<ACTION>([\s\S]*?)<\/ACTION>/);
        let actionBadge = '';

        if (actionMatch) {
          replyText = replyText.replace(/<ACTION>[\s\S]*?<\/ACTION>/, '').trim();
          try {
            const act = JSON.parse(actionMatch[1]);
            if (act.type === 'ADD_TASK' && act.title) {
              setProcTasks((prev) => [
                {
                  id: `PTASK-${Date.now()}`,
                  title: act.title,
                  supplier: act.supplier || 'General',
                  due: act.due || 'Today',
                  status: 'Pending',
                  followUpCount: 0,
                  createdAt: new Date().toLocaleDateString(),
                },
                ...prev,
              ]);
              actionBadge = isFa
                ? `✅ یادآوری پیگیری ثبت شد: «${act.title}»`
                : `✅ Follow-up reminder added: "${act.title}"`;
            } else if (act.type === 'FILTER_SUPPLIER' && act.supplier) {
              setSupplierFilter(act.supplier);
              setProcurementSubTab('prices');
              actionBadge = isFa
                ? `🔍 فیلتر تامین‌کننده روی «${act.supplier}» اعمال شد`
                : `🔍 Filtered price list by supplier: "${act.supplier}"`;
            }
          } catch {
            // Ignore malformed action JSON
          }
        }

        setChatMessages((prev) => [
          ...prev,
          { id: `MSG-${Date.now() + 1}`, role: 'agent', text: replyText, actionBadge },
        ]);
        setIsGeneratingAi(false);
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        return;
      }
    } catch {
      // Deterministic offline/fallback handler below
    }

    const lowerQ = query.toLowerCase();
    let reply = '';
    let actionBadge = '';

    if (/remind|order|follow\s*up|task|یادآور|سفارش|پیگیری|بخرم/.test(lowerQ)) {
      setProcTasks((prev) => [
        {
          id: `PTASK-${Date.now()}`,
          title: query,
          supplier: 'General',
          due: 'Today',
          status: 'Pending',
          followUpCount: 0,
          createdAt: new Date().toLocaleDateString(),
        },
        ...prev,
      ]);
      actionBadge = isFa
        ? '✅ این مورد به لیست یادآوری‌ها و پیگیری خرید اضافه شد.'
        : '✅ Added to your Procurement Follow-Up Reminders.';
      reply = isFa
        ? `حتماً! تسک «${query}» را در بخش یادآوری‌ها ثبت کردم تا با هم پیگیری کنیم تا انجام شود.`
        : `Got it! I've logged "${query}" in your Follow-Up Reminders so we can track it until completion.`;
    } else {
      const matchedSup = allSuppliersList.find(
        (s) => s !== 'All' && lowerQ.includes(s.toLowerCase())
      );
      if (matchedSup) {
        const supItems = items.filter(
          (it) =>
            it.bestSupplier === matchedSup ||
            (it.quotes || []).some((q) => q.supplier === matchedSup)
        );
        reply = isFa
          ? `📦 آیتم‌های مرتبط با تامین‌کننده «${matchedSup}» (${supItems.length} مورد):\n` +
            supItems
              .map((it) => `• ${it.name} (${it.sku}) — ${it.bestPrice} ${it.currency}`)
              .join('\n')
          : `📦 Items from "${matchedSup}" (${supItems.length} found):\n` +
            supItems
              .map((it) => `• ${it.name} (${it.sku}) — ${it.bestPrice} ${it.currency}`)
              .join('\n');
      } else {
        reply = isFa
          ? `📊 خلاصه وضعیت فعلی:\n• تعداد کل کالاهای ثبت‌شده: ${items.length}\n• تعداد تامین‌کنندگان: ${supplierSummary.length}\n• یادآوری‌های باز برای پیگیری: ${
              procTasks.filter((t) => t.status !== 'Done').length
            }\n\nمی‌توانید نام هر تامین‌کننده را بنویسید تا لیست کالاهایش را نشان دهم، یا بگویید چه سفارشی را برایتان یادآوری کنم.`
          : `📊 Live Procurement Summary:\n• Tracked SKUs: ${items.length}\n• Suppliers: ${supplierSummary.length}\n• Active Follow-Up Tasks: ${
              procTasks.filter((t) => t.status !== 'Done').length
            }\n\nAsk me to list all items from any supplier, compare quotes, or say "Remind me to order [item]" to create a follow-up task.`;
      }
    }

    setChatMessages((prev) => [
      ...prev,
      { id: `MSG-${Date.now() + 1}`, role: 'agent', text: reply, actionBadge },
    ]);
    setIsGeneratingAi(false);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  // ==========================================================================
  // HANDLERS: META-AGENT PROJECT BUILDER & SALON HUB
  // ==========================================================================
  const handleCreateProject = (e) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    const created = {
      id: `PRJ-${String(projects.length + 1).padStart(2, '0')}`,
      name: newProjName.trim(),
      nameFa: newProjName.trim(),
      role: newProjRole.trim() || 'Specialized AI Assistant',
      goal: newProjGoal.trim() || 'Automate workflows and centralize project data.',
      instructions:
        newProjInstructions.trim() ||
        'Act as a dedicated domain assistant. Use structured tables and concise summaries.',
      dataSources: ['Project Knowledge Base', 'Google Sheet Sync'],
      color: 'indigo',
    };
    setProjects((prev) => [created, ...prev]);
    setNewProjName('');
    setNewProjRole('');
    setNewProjGoal('');
    setNewProjInstructions('');
  };

  const handleAddSalonReminder = (e) => {
    e.preventDefault();
    if (!newReminderTitle.trim()) return;
    setReminders((prev) => [
      {
        id: `SREM-${Date.now()}`,
        title: newReminderTitle.trim(),
        time: newReminderTime.trim() || 'Today',
        done: false,
      },
      ...prev,
    ]);
    setNewReminderTitle('');
  };

  const handleGenerateSalonCampaign = () => {
    const offer = campaignOffer.trim() || '20% Off Keratin & Hair Spa Package';
    const copy = isFa
      ? `✨ پیشنهاد ویژه هفته در سالن ما ✨\n\n${offer}\n\nرزرو نوبت فقط تا پایان هفته با ظرفیت محدود!\nبرای رزرو سریع همین الان در واتساپ پیام بدهید 💇‍♀️💖`
      : `✨ Exclusive Weekly Beauty Offer ✨\n\n${offer}\n\nLimited slots available this week! Reply now on WhatsApp to reserve your appointment 💇‍♀️💖`;
    setGeneratedCampaignCopy(copy);
    setCampaigns((prev) => [
      { id: `CMP-${Date.now()}`, offer, copy, date: new Date().toLocaleDateString() },
      ...prev,
    ]);
  };

  const handleExportBackupJson = () => {
    const blob = new Blob(
      [JSON.stringify({ items, projects, procTasks, reminders, sheetUrl }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `project-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ==========================================================================
  // GITHUB / VERCEL DEPLOYMENT REPOSITORY GENERATOR
  // ==========================================================================
  const repoFiles = useMemo(() => {
    const packageJson = JSON.stringify(
      {
        name: 'project-hub-os',
        private: true,
        version: '1.0.0',
        type: 'module',
        scripts: {
          dev: 'vite',
          build: 'vite build',
          preview: 'vite preview',
        },
        dependencies: {
          react: '^18.3.1',
          'react-dom': '^18.3.1',
          firebase: '^11.0.0',
          'lucide-react': '^0.460.0',
        },
        devDependencies: {
          '@vitejs/plugin-react': '^4.3.4',
          autoprefixer: '^10.4.20',
          postcss: '^8.4.49',
          tailwindcss: '^3.4.15',
          vite: '^6.0.0',
        },
      },
      null,
      2
    );

    const indexHtml = `<!doctype html>
<html lang="fa">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Project Hub OS — Workspace & Procurement Command Center</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Vazirmatn:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="bg-[#090d16] text-slate-100 antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>`;

    const mainJsx = `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);`;

    const indexCss = `@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  font-family: 'Vazirmatn', 'Inter', system-ui, -apple-system, sans-serif;
}`;

    const tailwindConfig = `/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
};`;

    const viteConfig = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
});`;

    return {
      'package.json': packageJson,
      'index.html': indexHtml,
      'vite.config.js': viteConfig,
      'tailwind.config.js': tailwindConfig,
      'src/main.jsx': mainJsx,
      'src/index.css': indexCss,
    };
  }, []);

  const handleCopyRepoFile = (key, content) => {
    navigator.clipboard?.writeText(content);
    setCopiedFileKey(key);
    setTimeout(() => setCopiedFileKey(''), 2000);
  };

  const handleCopyFullAppCode = async () => {
    try {
      const response = await fetch(import.meta.url);
      if (response.ok) {
        const text = await response.text();
        if (text.includes('Project Hub OS')) {
          await navigator.clipboard.writeText(text);
          setCopiedAppCode(true);
          setTimeout(() => setCopiedAppCode(false), 3000);
          return;
        }
      }
    } catch {
      // Fallback handled below
    }
    const codeEl = document.querySelector('pre code, textarea[data-code-source]');
    if (codeEl) {
      await navigator.clipboard.writeText(codeEl.textContent || codeEl.value || '');
      setCopiedAppCode(true);
      setTimeout(() => setCopiedAppCode(false), 3000);
    }
  };

  const buildGithubDirectNewFileUrl = (filename, content) => {
    const cleanUser = githubUsername.trim();
    const cleanRepo = (githubRepoName || 'project-hub-os').trim();
    if (!cleanUser) return 'https://github.com/new';
    const encodedName = encodeURIComponent(filename);
    const encodedValue = encodeURIComponent(content);
    return `https://github.com/${cleanUser}/${cleanRepo}/new/main?filename=${encodedName}&value=${encodedValue}`;
  };

  const buildGithubEditAppUrl = () => {
    const cleanUser = githubUsername.trim();
    const cleanRepo = (githubRepoName || 'project-hub-os').trim();
    if (!cleanUser) return 'https://github.com';
    return `https://github.com/${cleanUser}/${cleanRepo}/edit/main/src/App.jsx`;
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================
  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      style={{ fontFamily: "'Vazirmatn', 'Inter', system-ui, sans-serif" }}
      className="min-h-screen bg-[#070b14] text-slate-100 selection:bg-emerald-500/30 relative overflow-x-hidden"
    >
      {/* Subtle Ambient SaaS Glow Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -start-40 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute top-20 -end-40 w-96 h-96 rounded-full bg-indigo-500/10 blur-3xl" />
      </div>

      {/* TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-30 bg-[#0b1120]/85 backdrop-blur-xl border-b border-white/10 px-4 sm:px-6 py-3.5 shadow-xl shadow-black/20">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-emerald-950/60 ring-1 ring-white/20">
              <LayoutDashboard className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-base sm:text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-emerald-200 bg-clip-text text-transparent">
                  Project Hub OS
                </h1>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 font-medium">
                  {isFa ? 'نسخه حرفه‌ای وب' : 'Pro Web App'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isFa
                  ? 'مدیریت متمرکز پروژه‌ها، خرید و استعلام قیمت، و عملیات سالن'
                  : 'Unified AI Projects, Procurement Command Center & Salon Operations'}
              </p>
            </div>
          </div>

          {/* MODULE SWITCHER TABS */}
          <nav className="flex items-center gap-1.5 bg-slate-950/80 p-1.5 rounded-2xl border border-white/10 shadow-inner">
            <button
              onClick={() => setActiveModule('architect')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeModule === 'architect'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-950/60'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>{isFa ? '۱. ایجنت سازنده پروژه' : '1. Project Architect'}</span>
            </button>

            <button
              onClick={() => setActiveModule('procurement')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeModule === 'procurement'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-950/60'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{isFa ? '۲. مدیر خرید و استعلام' : '2. Procurement Hub'}</span>
            </button>

            <button
              onClick={() => setActiveModule('salon')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeModule === 'salon'
                  ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-md shadow-rose-950/60'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Scissors className="w-4 h-4" />
              <span>{isFa ? '۳. مدیریت سالن' : '3. Salon Hub'}</span>
            </button>
          </nav>

          {/* RIGHT UTILITY CONTROLS */}
          <div className="flex items-center gap-2">
            {/* GitHub & Vercel Deploy Button */}
            <button
              onClick={() => setShowDeployModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-slate-800 to-slate-900 hover:from-slate-700 hover:to-slate-800 text-xs font-semibold text-white border border-white/15 shadow-sm transition"
            >
              <Github className="w-4 h-4 text-emerald-400" />
              <span>{isFa ? 'اتصال به GitHub و انتشار' : 'GitHub & Deploy'}</span>
            </button>

            {/* Cloud Status Pill */}
            <div
              className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs border ${
                cloudStatus === 'synced'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : cloudStatus === 'saving' || cloudStatus === 'connecting'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  : 'bg-slate-900/80 border-white/10 text-slate-400'
              }`}
            >
              {cloudStatus === 'synced' ? (
                <Cloud className="w-3.5 h-3.5" />
              ) : cloudStatus === 'offline' ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>
                {cloudStatus === 'synced'
                  ? isFa
                    ? `ذخیره ابری ${lastSavedAt}`
                    : `Cloud Saved ${lastSavedAt}`
                  : cloudStatus === 'saving'
                  ? isFa
                    ? 'در حال ذخیره...'
                    : 'Saving...'
                  : isFa
                  ? 'حالت محلی'
                  : 'Local Session'}
              </span>
            </div>

            <button
              onClick={handleExportBackupJson}
              title={isFa ? 'دانلود فایل پشتیبان JSON' : 'Download JSON Backup'}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-white/10 transition"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              onClick={() => setLang((prev) => (prev === 'fa' ? 'en' : 'fa'))}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-xs font-semibold text-slate-200 border border-white/10 transition"
            >
              <Languages className="w-4 h-4 text-emerald-400" />
              <span>{isFa ? 'English' : 'فارسی'}</span>
            </button>

            <button
              onClick={() => setShowGuideModal(true)}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-white/10 transition"
              title={isFa ? 'راهنمای سریع' : 'Quick Guide'}
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* ==================================================================== */}
        {/* MODULE 2: PROCUREMENT & QUOTATION COMMAND CENTER                     */}
        {/* ==================================================================== */}
        {activeModule === 'procurement' && (
          <div className="space-y-6">
            {/* EXECUTIVE KPI OVERVIEW STRIP */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-2xl bg-[#0e1526]/90 backdrop-blur border border-white/10 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    {isFa ? 'کل کالاهای دیتابیس' : 'Total Master SKUs'}
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                    {items.length}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                  <Table className="w-5 h-5" />
                </div>
              </div>

              <div className="rounded-2xl bg-[#0e1526]/90 backdrop-blur border border-white/10 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    {isFa ? 'تأمین‌کنندگان فعال' : 'Active Suppliers'}
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                    {supplierSummary.length}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
                  <Building2 className="w-5 h-5" />
                </div>
              </div>

              <div className="rounded-2xl bg-[#0e1526]/90 backdrop-blur border border-white/10 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    {isFa ? 'سفارش‌ها و پیگیری باز' : 'Open Follow-Ups'}
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-amber-300 mt-0.5">
                    {procTasks.filter((t) => t.status !== 'Done').length}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
                  <CalendarClock className="w-5 h-5" />
                </div>
              </div>

              <div
                onClick={() => setShowDeployModal(true)}
                className="cursor-pointer rounded-2xl bg-gradient-to-br from-emerald-950/60 to-indigo-950/60 hover:from-emerald-900/50 hover:to-indigo-900/50 border border-emerald-500/25 p-4 flex items-center justify-between transition"
              >
                <div>
                  <div className="text-xs text-emerald-300 font-medium">
                    {isFa ? 'میزبانی اختصاصی وب' : 'Standalone Web App'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white mt-1 flex items-center gap-1">
                    <span>{isFa ? 'انتشار روی GitHub / Vercel' : 'Deploy to GitHub / Vercel'}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white">
                  <Rocket className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* GOOGLE SHEETS LIVE CONNECTOR BAR */}
            <div className="rounded-2xl bg-[#0e1526]/90 backdrop-blur border border-white/10 p-4 sm:p-5 space-y-3 shadow-lg shadow-black/20">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm sm:text-base text-white">
                      {isFa
                        ? 'اتصال زنده به دیتابیس قیمت‌ها (Google Sheets CSV)'
                        : 'Live Master Price Database (Google Sheets CSV)'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {isFa
                        ? 'لینک شیت منتشرشده خود را همگام‌سازی کنید یا از اکسل مستقیماً کپی-پیست نمایید.'
                        : 'Sync from your published Google Sheet CSV link or paste rows directly from Excel.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setShowBulkPasteModal(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isFa ? 'کپی-پیست از اکسل' : 'Paste from Excel'}</span>
                  </button>

                  <button
                    onClick={() => setShowAddItemForm((v) => !v)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isFa ? 'افزودن کالا' : 'Add Item'}</span>
                  </button>

                  {sheetHeaders.length > 0 && (
                    <button
                      onClick={() => setShowColumnMapper((v) => !v)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 border border-slate-700 transition"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{isFa ? 'تنظیم ستون‌ها' : 'Map Columns'}</span>
                    </button>
                  )}

                  {items.length > 0 && (
                    <button
                      onClick={handleClearAllItems}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-300 border border-rose-500/30 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isFa ? 'پاک کردن همه' : 'Clear All'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 px-3.5 py-2 text-xs font-mono text-slate-200 outline-none"
                />
                <button
                  onClick={() => handleSyncGoogleSheet()}
                  disabled={isSyncing}
                  className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>
                    {isSyncing
                      ? isFa
                        ? 'در حال همگام‌سازی...'
                        : 'Syncing...'
                      : isFa
                      ? 'همگام‌سازی شیت'
                      : 'Sync Sheet'}
                  </span>
                </button>
              </div>

              {syncStatus && (
                <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-1.5">
                  {syncStatus}
                </div>
              )}

              {/* Optional Column Mapper Drawer */}
              {showColumnMapper && sheetHeaders.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                  {[
                    { key: 'sku', label: isFa ? 'ستون کد کالا' : 'SKU Column' },
                    { key: 'name', label: isFa ? 'ستون نام کالا' : 'Item Name Column' },
                    { key: 'category', label: isFa ? 'ستون دسته‌بندی' : 'Category Column' },
                    { key: 'price', label: isFa ? 'ستون قیمت' : 'Price Column' },
                    { key: 'unit', label: isFa ? 'ستون واحد' : 'Unit Column' },
                    { key: 'supplier', label: isFa ? 'ستون تامین‌کننده' : 'Supplier Column' },
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] text-slate-400 mb-1">{field.label}</label>
                      <select
                        value={colMap[field.key]}
                        onChange={(e) => handleUpdateColumnMapping(field.key, e.target.value)}
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs text-white outline-none"
                      >
                        <option value={-1}>-- None --</option>
                        {sheetHeaders.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {/* Optional Manual Single Item Form */}
              {showAddItemForm && (
                <form
                  onSubmit={handleAddManualItem}
                  className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs"
                >
                  <input
                    type="text"
                    placeholder={isFa ? 'کد کالا (SKU)' : 'SKU'}
                    value={manualItem.sku}
                    onChange={(e) => setManualItem({ ...manualItem, sku: e.target.value })}
                    className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder={isFa ? 'نام کالا *' : 'Item Name *'}
                    value={manualItem.name}
                    onChange={(e) => setManualItem({ ...manualItem, name: e.target.value })}
                    className="sm:col-span-2 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-2 text-white outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder={isFa ? 'قیمت (AED)' : 'Price (AED)'}
                    value={manualItem.price}
                    onChange={(e) => setManualItem({ ...manualItem, price: e.target.value })}
                    className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    placeholder={isFa ? 'تامین‌کننده' : 'Supplier'}
                    value={manualItem.supplier}
                    onChange={(e) => setManualItem({ ...manualItem, supplier: e.target.value })}
                    className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-2 text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2 px-3"
                  >
                    {isFa ? 'ذخیره کالا' : 'Save Item'}
                  </button>
                </form>
              )}
            </div>

            {/* PROCUREMENT SUB-NAVIGATION BAR */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 p-2 rounded-2xl border border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setProcurementSubTab('prices')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition ${
                    procurementSubTab === 'prices'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Table className="w-4 h-4" />
                  <span>{isFa ? '۱. لیست قیمت‌ها و جستجو' : '1. Master Price List'}</span>
                </button>

                <button
                  onClick={() => setProcurementSubTab('quotes')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition ${
                    procurementSubTab === 'quotes'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isFa ? '۲. آپلود و تحلیل کوتیشن (AI)' : '2. Upload & Match Quotation'}
                  </span>
                </button>

                <button
                  onClick={() => setProcurementSubTab('suppliers')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition ${
                    procurementSubTab === 'suppliers'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>
                    {isFa ? '۳. مقایسه تأمین‌کنندگان و LPO' : '3. Supplier Comparison & LPO'}
                  </span>
                </button>

                <button
                  onClick={() => setProcurementSubTab('tasks')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition ${
                    procurementSubTab === 'tasks'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <ListTodo className="w-4 h-4" />
                  <span>
                    {isFa ? '۴. یادآوری و پیگیری سفارش‌ها' : '4. Tasks & Follow-Ups'}
                    {procTasks.filter((t) => t.status !== 'Done').length > 0
                      ? ` (${procTasks.filter((t) => t.status !== 'Done').length})`
                      : ''}
                  </span>
                </button>

                <button
                  onClick={() => setProcurementSubTab('reports')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition ${
                    procurementSubTab === 'reports'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{isFa ? '۵. چت با ایجنت خرید' : '5. Procurement Agent Chat'}</span>
                </button>
              </div>

              <div className="text-xs text-slate-400 px-2">
                {items.length} {isFa ? 'کالا' : 'SKUs'} • {supplierSummary.length}{' '}
                {isFa ? 'تامین‌کننده' : 'Suppliers'}
              </div>
            </div>

            {/* SUB-TAB 2A: PRICE LIST & SEARCH */}
            {procurementSubTab === 'prices' && (
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                <div className="flex flex-col md:flex-row gap-3 justify-between">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isFa
                          ? 'جستجوی سریع در تمام ستون‌های شیت (نام کالا، کد، قیمت، تامین‌کننده...)'
                          : 'Instant search across all sheet columns (item name, SKU, supplier, notes...)'
                      }
                      className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-sm text-white outline-none"
                    />
                  </div>

                  {/* Supplier Filter Dropdown */}
                  {allSuppliersList.length > 1 && (
                    <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
                      <Filter className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <select
                        value={supplierFilter}
                        onChange={(e) => setSupplierFilter(e.target.value)}
                        className="bg-transparent text-xs text-slate-200 outline-none max-w-[180px]"
                      >
                        <option value="All" className="bg-slate-900">
                          {isFa ? 'همه تامین‌کنندگان' : 'All Suppliers'}
                        </option>
                        {allSuppliersList
                          .filter((s) => s !== 'All')
                          .map((sup) => (
                            <option key={sup} value={sup} className="bg-slate-900">
                              {sup}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {sheetHeaders.length > 0 && (
                      <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1 text-xs">
                        <button
                          onClick={() => setTableViewMode('standard')}
                          className={`px-2.5 py-1 rounded-lg transition ${
                            tableViewMode === 'standard'
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {isFa ? 'نمای استاندارد' : 'Standard'}
                        </button>
                        <button
                          onClick={() => setTableViewMode('raw')}
                          className={`px-2.5 py-1 rounded-lg transition ${
                            tableViewMode === 'raw'
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {isFa ? 'تمام ستون‌های شیت' : 'All Sheet Columns'}
                        </button>
                      </div>
                    )}

                    {categories.length > 1 && (
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-200 outline-none"
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat === 'All' ? (isFa ? 'همه دسته‌ها' : 'All Categories') : cat}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {filteredItems.length === 0 ? (
                  <div className="p-10 text-center rounded-2xl bg-slate-950 border border-dashed border-slate-800 space-y-2">
                    <FileSpreadsheet className="w-8 h-8 text-slate-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-300">
                      {isFa ? 'هنوز آیتمی برای نمایش وجود ندارد' : 'No items to display yet'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {isFa
                        ? 'دکمه «همگام‌سازی شیت» را بزنید یا اطلاعات را از اکسل کپی-پیست کنید.'
                        : 'Click "Sync Sheet" above or paste rows from Excel to populate your catalog.'}
                    </p>
                  </div>
                ) : tableViewMode === 'raw' && sheetHeaders.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full text-xs text-start border-collapse">
                      <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                        <tr>
                          {sheetHeaders.map((h, i) => (
                            <th key={i} className="px-3.5 py-3 font-semibold whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredItems.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-950/60">
                            {sheetHeaders.map((_, cIdx) => (
                              <td key={cIdx} className="px-3.5 py-2.5 text-slate-200 whitespace-nowrap">
                                {item.rawRow?.[cIdx] || '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full text-xs sm:text-sm text-start border-collapse">
                      <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 text-xs">
                        <tr>
                          <th className="px-4 py-3 font-semibold">SKU</th>
                          <th className="px-4 py-3 font-semibold">
                            {isFa ? 'نام کالا' : 'Item Name'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {isFa ? 'دسته‌بندی' : 'Category'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {isFa ? 'بهترین قیمت' : 'Best Price'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {isFa ? 'بهترین تأمین‌کننده' : 'Best Supplier'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {isFa ? 'تعداد استعلام' : 'Quotes'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredItems.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-950/60 transition">
                            <td className="px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">
                              {item.sku}
                            </td>
                            <td className="px-4 py-3 font-medium text-white">{item.name}</td>
                            <td className="px-4 py-3 text-xs text-slate-400">{item.category}</td>
                            <td className="px-4 py-3 font-bold text-emerald-400 whitespace-nowrap">
                              {item.bestPrice > 0
                                ? `${item.bestPrice.toFixed(2)} ${item.currency}`
                                : '-'}
                              <span className="text-[11px] font-normal text-slate-500">
                                {' '}
                                / {item.unit}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-200">
                              <button
                                onClick={() => setSupplierFilter(item.bestSupplier)}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-emerald-600/30 hover:text-emerald-200 border border-slate-700 transition"
                              >
                                {item.bestSupplier}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-400">
                              {(item.quotes || []).length}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB 2B: QUOTATION UPLOAD, AI MATCHING & MANUAL RE-ASSIGNMENT */}
            {procurementSubTab === 'quotes' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-emerald-400" />
                    <h3 className="font-bold text-base text-white">
                      {isFa
                        ? 'آپلود فایل یا پیست متن پیش‌فاکتور (Quotation)'
                        : 'Upload Quotation File (PDF / Image / CSV) or Paste Text'}
                    </h3>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    {isFa
                      ? 'فایل پیش‌فاکتور (PDF، عکس یا CSV) را آپلود کنید یا متن آن را پیست کنید. هوش مصنوعی آیتم‌ها را با لیست شما تطبیق می‌دهد و اگر موردی اشتباه بود می‌توانید دستی اصلاح کنید:'
                      : 'Upload a quotation PDF/photo/CSV or paste text below. AI matches each line item against your existing price list, and you can manually override any match before saving:'}
                  </p>

                  {/* Multimodal File Upload Box */}
                  <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl bg-slate-950 border border-dashed border-slate-700 hover:border-emerald-500 cursor-pointer transition">
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
                      <Paperclip className="w-4 h-4" />
                      <span>
                        {quoteFile
                          ? quoteFile.name
                          : isFa
                          ? 'انتخاب فایل پیش‌فاکتور (PDF, PNG, JPG, CSV)'
                          : 'Click to upload Quotation (PDF, Image, CSV)'}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {isFa
                        ? 'پشتیبانی از تصویر پیش‌فاکتور، فایل PDF و متن'
                        : 'Supports scanned quotes, PDFs, screenshots & CSV'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.txt"
                      onChange={handleQuoteFileSelect}
                      className="hidden"
                    />
                  </label>

                  {quoteFile && (
                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-slate-200 truncate">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        {quoteFile.name}
                      </span>
                      <button
                        onClick={() => setQuoteFile(null)}
                        className="text-rose-400 hover:underline shrink-0"
                      >
                        {isFa ? 'حذف' : 'Remove'}
                      </button>
                    </div>
                  )}

                  <textarea
                    rows={6}
                    value={quoteInputText}
                    onChange={(e) => setQuoteInputText(e.target.value)}
                    placeholder={
                      isFa
                        ? 'یا متن پیش‌فاکتور را اینجا پیست کنید:\nSupplier: Al Noor Trading\nItem: A4 Paper | Price: 14.50'
                        : 'Or paste quotation text here:\nSupplier: Al Noor Trading\nItem: A4 Copy Paper 80gsm | Price: 14.50'
                    }
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 p-3.5 text-xs font-mono text-slate-200 outline-none"
                  />

                  <button
                    onClick={handleParseQuotationsWithAI}
                    disabled={isParsingAiQuote}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isParsingAiQuote
                        ? isFa
                          ? 'در حال خواندن و تطبیق آیتم‌ها...'
                          : 'Extracting & Matching Items...'
                        : isFa
                        ? '۱. تحلیل و تطبیق با لیست کالاها'
                        : '1. Extract & Match Against Price List'}
                    </span>
                  </button>

                  {quoteParseMessage && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 leading-relaxed">
                      {quoteParseMessage}
                    </div>
                  )}
                </div>

                {/* Right Column: Interactive Review & Manual Item Re-Assignment */}
                <div className="lg:col-span-7 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-base text-white">
                      {isFa
                        ? '۲. بررسی تطبیق کالاها و اصلاح دستی'
                        : '2. Review Matched Items & Manual Override'}
                    </h3>
                    {parsedQuoteDraft && parsedQuoteDraft.rows.length > 0 && (
                      <button
                        onClick={handleCommitQuoteDraftToMaster}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {isFa
                            ? 'تایید نهایی و ذخیره در لیست قیمت'
                            : 'Save & Apply to Master Price List'}
                        </span>
                      </button>
                    )}
                  </div>

                  {parsedQuoteDraft && parsedQuoteDraft.rows.length > 0 ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">
                            {isFa ? 'تامین‌کننده:' : 'Supplier:'}
                          </span>
                          <input
                            type="text"
                            value={parsedQuoteDraft.supplier}
                            onChange={(e) =>
                              setParsedQuoteDraft((prev) => ({
                                ...prev,
                                supplier: e.target.value,
                              }))
                            }
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-white font-semibold outline-none"
                          />
                        </div>
                        <span className="text-slate-400">
                          {parsedQuoteDraft.paymentTerms} • {parsedQuoteDraft.leadTimeDays}{' '}
                          {isFa ? 'روز' : 'days'}
                        </span>
                      </div>

                      <div className="space-y-2.5 max-h-[440px] overflow-y-auto pe-1">
                        {parsedQuoteDraft.rows.map((r) => {
                          const matchedObj = items.find((it) => it.id === r.matchedItemId);
                          const prevBest = matchedObj ? matchedObj.bestPrice : 0;
                          const diffAed = prevBest > 0 ? r.newPrice - prevBest : 0;
                          const diffPct =
                            prevBest > 0 ? ((diffAed / prevBest) * 100).toFixed(1) : '0.0';

                          return (
                            <div
                              key={r.rowId}
                              className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-[11px] text-slate-400">
                                    {isFa ? 'متن داخل پیش‌فاکتور:' : 'Quoted Line Item:'}
                                  </div>
                                  <div className="font-semibold text-white text-sm">
                                    {r.extractedName}
                                  </div>
                                </div>
                                <div className="text-end shrink-0">
                                  <div className="font-bold text-emerald-400 text-sm">
                                    {r.newPrice.toFixed(2)} AED
                                  </div>
                                  {matchedObj && prevBest > 0 ? (
                                    <div
                                      className={`text-[11px] font-medium ${
                                        r.newPrice <= prevBest
                                          ? 'text-emerald-300'
                                          : 'text-rose-300'
                                      }`}
                                    >
                                      {r.newPrice <= prevBest
                                        ? isFa
                                          ? `بهتر از قیمت فعلی (${prevBest.toFixed(2)})`
                                          : `Beats current best (${prevBest.toFixed(2)})`
                                        : `+${diffPct}% vs current (${prevBest.toFixed(2)})`}
                                    </div>
                                  ) : (
                                    <div className="text-[11px] text-amber-300">
                                      {isFa ? 'کالای جدید ثبت می‌شود' : 'Will add as new item'}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Manual Override Dropdown */}
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-800/80">
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                                  <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
                                  {isFa ? 'مقایسه با کالای:' : 'Matched Master Item:'}
                                </span>
                                <select
                                  value={r.matchedItemId}
                                  onChange={(e) => handleManualRematchRow(r.rowId, e.target.value)}
                                  className="flex-1 rounded-lg bg-slate-900 border border-slate-700 focus:border-emerald-500 px-2.5 py-1.5 text-xs text-white outline-none"
                                >
                                  <option value="__NEW__">
                                    {isFa
                                      ? '+ افزودن به عنوان کالای جدید (بدون تطبیق)'
                                      : '+ Create as New Item (No Match)'}
                                  </option>
                                  {items.map((it) => (
                                    <option key={it.id} value={it.id}>
                                      {it.name} ({it.sku}) — {it.bestPrice.toFixed(2)} {it.currency}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="min-h-[260px] flex items-center justify-center rounded-xl bg-slate-950 border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                      {isFa
                        ? 'پس از آپلود فایل یا پیست متن پیش‌فاکتور در سمت چپ، لیست تطبیق‌داده‌شده اینجا نمایش داده می‌شود تا در صورت نیاز دستی اصلاح و ذخیره کنید.'
                        : 'Upload a quote file or paste text on the left to inspect matched items and manually adjust any pairing here.'}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 2C: SUPPLIER COMPARISON & LPO GENERATOR */}
            {procurementSubTab === 'suppliers' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  {supplierSummary.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
                      {isFa
                        ? 'هنوز تامین‌کننده‌ای ثبت نشده است. ابتدا شیت قیمت‌ها را همگام‌سازی کنید یا پیش‌فاکتور آپلود نمایید.'
                        : 'No suppliers recorded yet. Sync your price sheet or upload a quotation first.'}
                    </div>
                  ) : (
                    supplierSummary.map((sup) => (
                      <div
                        key={sup.supplier}
                        className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-white text-sm">{sup.supplier}</h4>
                            <p className="text-xs text-slate-400">
                              {sup.itemCount} {isFa ? 'کالا' : 'items'} • {sup.paymentTerms} •{' '}
                              {sup.avgLeadTime} {isFa ? 'روز تحویل' : 'days lead time'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setSupplierFilter(sup.supplier);
                                setProcurementSubTab('prices');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
                            >
                              {isFa ? 'مشاهده کالاها' : 'Filter Items'}
                            </button>
                            <button
                              onClick={() => handleGenerateLpo(sup)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                            >
                              {isFa ? 'صدور متن سفارش (LPO)' : 'Draft LPO'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-white">
                      {selectedLpoSupplier
                        ? `${isFa ? 'پیش‌نویس LPO برای' : 'LPO Draft for'} ${selectedLpoSupplier}`
                        : isFa
                        ? 'پیش‌نویس سفارش خرید (LPO)'
                        : 'Purchase Order (LPO) Draft'}
                    </h3>
                    {lpoDraftText && (
                      <button
                        onClick={() => navigator.clipboard?.writeText(lpoDraftText)}
                        className="flex items-center gap-1 text-xs text-emerald-400 hover:underline"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{isFa ? 'کپی متن' : 'Copy'}</span>
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={12}
                    value={lpoDraftText}
                    onChange={(e) => setLpoDraftText(e.target.value)}
                    placeholder={
                      isFa
                        ? 'روی دکمه «صدور متن سفارش (LPO)» کنار هر تامین‌کننده کلیک کنید...'
                        : 'Click "Draft LPO" next to any supplier to generate a ready-to-send order email...'
                    }
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs text-slate-200 outline-none leading-relaxed"
                  />
                </div>
              </div>
            )}

            {/* SUB-TAB 2D: PROCUREMENT TASKS & FOLLOW-UP REMINDERS */}
            {procurementSubTab === 'tasks' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-5 h-5 text-emerald-400" />
                    <h3 className="font-bold text-base text-white">
                      {isFa
                        ? 'ثبت یادآوری سفارش یا کار خرید'
                        : 'Add Order / Procurement Follow-Up Reminder'}
                    </h3>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    {isFa
                      ? 'هر سفارشی که باید بدهید یا کار خریدی که نیاز به پیگیری دارد را بنویسید (یا مستقیم در چت ایجنت بگویید) تا اینجا پیگیری شود:'
                      : 'Type anything you need to order or follow up on (or tell your AI Agent in chat) to track it until completion:'}
                  </p>

                  <form onSubmit={handleAddProcTask} className="space-y-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        {isFa ? 'شرح سفارش یا کار *' : 'Order / Task Description *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={newProcTaskTitle}
                        onChange={(e) => setNewProcTaskTitle(e.target.value)}
                        placeholder={
                          isFa
                            ? 'مثلاً: سفارش ۵۰ کارتن کاغذ A4 و پیگیری فاکتور از Al Noor'
                            : 'e.g., Order 50 boxes A4 paper & follow up invoice from Al Noor'
                        }
                        className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 px-3.5 py-2.5 text-sm text-white outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          {isFa ? 'تامین‌کننده مرتبط' : 'Supplier'}
                        </label>
                        <input
                          type="text"
                          value={newProcTaskSupplier}
                          onChange={(e) => setNewProcTaskSupplier(e.target.value)}
                          placeholder={isFa ? 'نام تامین‌کننده' : 'Vendor name'}
                          className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          {isFa ? 'زمان پیگیری' : 'Follow-Up Time'}
                        </label>
                        <input
                          type="text"
                          value={newProcTaskDue}
                          onChange={(e) => setNewProcTaskDue(e.target.value)}
                          placeholder="Tomorrow 10:00 AM"
                          className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition"
                    >
                      {isFa ? 'ثبت در لیست پیگیری‌ها' : 'Add Follow-Up Reminder'}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-base text-white">
                      {isFa ? 'لیست کارها و پیگیری‌های سفارش' : 'Active Follow-Up Queue'}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {['All', 'Pending', 'Following Up', 'Done'].map((st) => (
                        <button
                          key={st}
                          onClick={() => setProcTaskFilter(st)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                            procTaskFilter === st
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredProcTasks.length === 0 ? (
                    <div className="p-8 text-center rounded-xl bg-slate-950 border border-dashed border-slate-800 text-xs text-slate-400">
                      {isFa
                        ? 'هنوز یادآوری یا سفارشی ثبت نشده است. از فرم سمت چپ یا چت ایجنت استفاده کنید.'
                        : 'No follow-up tasks yet. Add one on the left or ask your Procurement Agent in chat.'}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredProcTasks.map((task) => (
                        <div
                          key={task.id}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition ${
                            task.status === 'Done'
                              ? 'bg-slate-950/50 border-slate-800/60 opacity-65'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <div className="space-y-1 flex-1">
                            <div
                              className={`text-sm font-semibold ${
                                task.status === 'Done'
                                  ? 'line-through text-slate-400'
                                  : 'text-white'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                                {task.supplier}
                              </span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {task.due}
                              </span>
                              {task.followUpCount > 0 && (
                                <span className="text-amber-300">
                                  ({task.followUpCount}x follow-up)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => cycleProcTaskStatus(task.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                                task.status === 'Done'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : task.status === 'Following Up'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                              }`}
                            >
                              {task.status === 'Pending'
                                ? isFa
                                  ? 'شروع پیگیری'
                                  : 'Pending → Follow Up'
                                : task.status === 'Following Up'
                                ? isFa
                                  ? 'در حال پیگیری ✓'
                                  : 'Following Up → Done'
                                : isFa
                                ? 'انجام شد ✓'
                                : 'Done ✓'}
                            </button>

                            <button
                              onClick={() => deleteProcTask(task.id)}
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-900"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 2E: CONVERSATIONAL PROCUREMENT AI AGENT CHAT */}
            {procurementSubTab === 'reports' && (
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-emerald-400" />
                    <div>
                      <h3 className="font-bold text-base text-white">
                        {isFa
                          ? 'چت مستقیم با ایجنت خرید (جستجوی تامین‌کننده، مقایسه و ثبت پیگیری)'
                          : 'Conversational Procurement Agent (Supplier Search, Analysis & Follow-Ups)'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {isFa
                          ? 'بپرسید «همه آیتم‌های تامین‌کننده X را نشان بده» یا بگویید «یادآوری کن فلان کالا را سفارش بدهم»'
                          : 'Ask "Show all items from [Supplier]" or say "Remind me to order [Item] tomorrow"'}
                      </p>
                    </div>
                  </div>

                  {chatMessages.length > 0 && (
                    <button
                      onClick={() => setChatMessages([])}
                      className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                    >
                      {isFa ? 'پاک کردن چت' : 'Clear Chat'}
                    </button>
                  )}
                </div>

                {/* Quick Action Prompt Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    isFa
                      ? 'همه آیتم‌های ارزان‌ترین تامین‌کننده را لیست کن'
                      : 'List all items grouped by best supplier',
                    isFa
                      ? 'یادآوری ثبت کن فردا صبح سفارش جدید را پیگیری کنم'
                      : 'Remind me to follow up on pending orders tomorrow at 10 AM',
                    isFa
                      ? 'ایمیل چانه‌زنی برای کاهش قیمت بنویس'
                      : 'Draft a price-reduction negotiation email',
                  ].map((chip, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSendAgentChat(chip)}
                      className="text-xs px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Chat Transcript Feed */}
                <div className="min-h-[280px] max-h-[420px] overflow-y-auto rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                  {chatMessages.length === 0 ? (
                    <div className="h-56 flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2">
                      <Sparkles className="w-7 h-7 text-emerald-500/60" />
                      <p>
                        {isFa
                          ? 'ایجنت به تمام لیست قیمت‌های شیت، تامین‌کنندگان و تسک‌های پیگیری شما متصل است. همین الان پیام بدهید:'
                          : 'Your Procurement Agent is connected to your live Price List, Suppliers, and Follow-Up Reminders. Start chatting below:'}
                      </p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          msg.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                            msg.role === 'user'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 border border-slate-800 text-slate-200'
                          }`}
                        >
                          {msg.text}
                          {msg.actionBadge && (
                            <div className="mt-2 pt-2 border-t border-slate-700/70 text-[11px] font-semibold text-emerald-300">
                              {msg.actionBadge}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendAgentChat();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={
                      isFa
                        ? 'پیام خود را به ایجنت خرید بنویسید (جستجوی تامین‌کننده، مقایسه قیمت، ثبت یادآوری سفارش)...'
                        : 'Message your Procurement Agent (e.g., Show all items from supplier X, or remind me to order Y)...'
                    }
                    className="flex-1 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 px-4 py-3 text-sm text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isGeneratingAi || !chatInput.trim()}
                    className="flex items-center gap-1.5 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isFa ? 'ارسال' : 'Send'}</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 1: META-AGENT / PROJECT ARCHITECT BUILDER                     */}
        {/* ==================================================================== */}
        {activeModule === 'architect' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-indigo-400" />
                <h2 className="font-bold text-base text-white">
                  {isFa ? 'ساخت پروژه / ایجنت جدید' : 'Create New AI Project / Agent'}
                </h2>
              </div>
              <form onSubmit={handleCreateProject} className="space-y-3 text-xs">
                <input
                  type="text"
                  required
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder={isFa ? 'نام پروژه (مثلاً: مدیریت قراردادها)' : 'Project Name'}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white outline-none"
                />
                <input
                  type="text"
                  value={newProjRole}
                  onChange={(e) => setNewProjRole(e.target.value)}
                  placeholder={isFa ? 'نقش هوش مصنوعی' : 'AI Persona / Role'}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={newProjGoal}
                  onChange={(e) => setNewProjGoal(e.target.value)}
                  placeholder={isFa ? 'هدف اصلی پروژه' : 'Core Objective'}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-white outline-none"
                />
                <textarea
                  rows={4}
                  value={newProjInstructions}
                  onChange={(e) => setNewProjInstructions(e.target.value)}
                  placeholder={
                    isFa
                      ? 'دستورالعمل‌های ثابت پروژه (Custom Instructions)...'
                      : 'Permanent Project Instructions...'
                  }
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white outline-none"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition"
                >
                  {isFa ? 'ایجاد فضای کاری پروژه' : 'Create Project Workspace'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-white text-base">
                      {isFa ? p.nameFa || p.name : p.name}
                    </h3>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                      {p.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{p.goal}</p>
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                    {p.instructions}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 3: SALON OPERATIONS & MARKETING HUB                           */}
        {/* ==================================================================== */}
        {activeModule === 'salon' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-rose-400" />
                <h2 className="font-bold text-base text-white">
                  {isFa ? 'یادآوری‌ها و چک‌لیست روزانه سالن' : 'Salon Daily Tasks & Reminders'}
                </h2>
              </div>
              <form onSubmit={handleAddSalonReminder} className="flex gap-2">
                <input
                  type="text"
                  value={newReminderTitle}
                  onChange={(e) => setNewReminderTitle(e.target.value)}
                  placeholder={isFa ? 'مثلاً: سفارش رنگ مو و کراتین...' : 'New salon task...'}
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={newReminderTime}
                  onChange={(e) => setNewReminderTime(e.target.value)}
                  placeholder="Today 6:00 PM"
                  className="w-32 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition"
                >
                  {isFa ? 'افزودن' : 'Add'}
                </button>
              </form>

              <div className="space-y-2">
                {reminders.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-slate-950 border border-dashed border-slate-800 text-xs text-slate-400">
                    {isFa ? 'هنوز یادآوری برای سالن ثبت نشده است.' : 'No salon tasks added yet.'}
                  </div>
                ) : (
                  reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={rem.done}
                          onChange={() =>
                            setReminders((prev) =>
                              prev.map((r) => (r.id === rem.id ? { ...r, done: !r.done } : r))
                            )
                          }
                          className="rounded accent-rose-500"
                        />
                        <span className={rem.done ? 'line-through text-slate-500' : 'text-white'}>
                          {rem.title}
                        </span>
                      </label>
                      <span className="text-[11px] text-slate-400">{rem.time}</span>
                      <button
                        onClick={() =>
                          setReminders((prev) => prev.filter((r) => r.id !== rem.id))
                        }
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-rose-400" />
                <h2 className="font-bold text-base text-white">
                  {isFa ? 'تولید محتوای بازاریابی و پیشنهاد ویژه' : 'Salon Marketing & Promo Generator'}
                </h2>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={campaignOffer}
                  onChange={(e) => setCampaignOffer(e.target.value)}
                  placeholder={
                    isFa
                      ? 'مثلاً: ۲۰٪ تخفیف پکیج کراتین و احیای مو تا پایان هفته'
                      : 'e.g. 20% Off Keratin & Hair Spa Package'
                  }
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-white outline-none"
                />
                <button
                  onClick={handleGenerateSalonCampaign}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition"
                >
                  {isFa ? 'تولید متن تبلیغ' : 'Generate'}
                </button>
              </div>
              {generatedCampaignCopy && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {generatedCampaignCopy}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* BULK PASTE FROM EXCEL MODAL */}
      {showBulkPasteModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xl w-full rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <ClipboardPaste className="w-5 h-5 text-emerald-400" />
                <span>{isFa ? 'کپی-پیست مستقیم از اکسل / گوگل شیت' : 'Paste Rows from Excel / Sheet'}</span>
              </h3>
              <button onClick={() => setShowBulkPasteModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              {isFa
                ? 'ردیف‌ها را از اکسل کپی و اینجا پیست کنید (ترتیب ستون‌ها: نام کالا | قیمت | واحد | تامین‌کننده | دسته‌بندی):'
                : 'Copy rows from Excel and paste below (Columns: Item Name | Price | Unit | Supplier | Category):'}
            </p>
            <textarea
              rows={7}
              value={bulkPasteText}
              onChange={(e) => setBulkPasteText(e.target.value)}
              placeholder={'A4 Copy Paper\t14.50\tBox\tAl Noor Trading\tStationery'}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-white outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowBulkPasteModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300"
              >
                {isFa ? 'انصراف' : 'Cancel'}
              </button>
              <button
                onClick={handleBulkPasteImport}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
              >
                {isFa ? 'وارد کردن ردیف‌ها' : 'Import Rows'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GITHUB & VERCEL DEPLOYMENT + API SETTINGS MODAL */}
      {showDeployModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-3xl w-full rounded-3xl bg-[#0e1526] border border-white/15 p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-white">
                    {isFa
                      ? 'اتصال تک‌کلیکی به اکانت GitHub شما و انتشار Web App'
                      : '1-Click GitHub Repository Builder & Web App Deploy'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isFa
                      ? 'چون در کروم لاگین هستید، با زدن دکمه‌های زیر فایل‌ها مستقیماً در صفحه ساخت فایل GitHub شما پر و باز می‌شوند.'
                      : 'Since you are logged into GitHub in Chrome, clicking any button below opens GitHub with the file pre-filled and ready to commit.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowDeployModal(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: GitHub Username & Repo Name + 1-Click Create Repo */}
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-emerald-500/25 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Github className="w-4 h-4" />
                  <span>
                    {isFa
                      ? 'قدم ۱: نام کاربری GitHub خود را وارد کنید و مخزن را بسازید'
                      : 'Step 1: Enter your GitHub Username & Create Repository'}
                  </span>
                </span>
                <a
                  href={`https://github.com/new?name=${encodeURIComponent(
                    (githubRepoName || 'project-hub-os').trim()
                  )}&description=${encodeURIComponent('Project Hub OS Web App')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                >
                  <span>{isFa ? 'باز کردن صفحه ساخت مخزن در GitHub' : 'Open GitHub New Repo'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isFa ? 'نام کاربری گیت‌هاب (GitHub Username) *' : 'GitHub Username *'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={githubUsername}
                    onChange={(e) => handleSaveGithubInfo(e.target.value, githubRepoName)}
                    placeholder="e.g. ali-mohammadi"
                    className="w-full rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-500 px-3.5 py-2 text-xs font-mono text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isFa ? 'نام مخزن (Repository Name)' : 'Repository Name'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={githubRepoName}
                    onChange={(e) => handleSaveGithubInfo(githubUsername, e.target.value)}
                    placeholder="project-hub-os"
                    className="w-full rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-500 px-3.5 py-2 text-xs font-mono text-white outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Gemini API Key for Standalone Hosting */}
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {isFa
                      ? 'قدم ۲: کلید API جمینای (برای کارکرد هوش مصنوعی در سایت شخصی شما)'
                      : 'Step 2: Gemini API Key (Stored locally in your browser)'}
                  </span>
                </label>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <span>{isFa ? 'دریافت رایگان از Google AI Studio' : 'Get Free Key'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <input
                type="password"
                dir="ltr"
                value={geminiApiKey}
                onChange={(e) => handleSaveGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-500 px-3.5 py-2 text-xs font-mono text-white outline-none"
              />
            </div>

            {/* Step 3: 1-Click Direct File Creation Links on GitHub */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">
                  {isFa
                    ? 'قدم ۳: ساخت مستقیم فایل‌ها در GitHub (روی دکمه سبز هر فایل بزنید تا آماده Commit باز شود):'
                    : 'Step 3: 1-Click Create Files Directly on GitHub:'}
                </span>
                {githubUsername.trim() && (
                  <a
                    href={buildGithubEditAppUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline"
                  >
                    <span>
                      {isFa
                        ? 'لینک مستقیم آپدیت آینده src/App.jsx'
                        : 'Direct Future Update Link (src/App.jsx)'}
                    </span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {!githubUsername.trim() && (
                <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2">
                  {isFa
                    ? 'ابتدا نام کاربری GitHub خود را در کادر بالا بنویسید تا دکمه‌های «ساخت مستقیم در گیت‌هاب» فعال شوند.'
                    : 'Enter your GitHub Username in Step 1 above to unlock the 1-click GitHub file creation buttons.'}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.entries(repoFiles).map(([filename, content]) => (
                  <div
                    key={filename}
                    className="p-3 rounded-xl bg-slate-950 border border-white/10 flex items-center justify-between gap-2"
                  >
                    <span className="font-mono text-xs text-slate-200 truncate">{filename}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleCopyRepoFile(filename, content)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 transition"
                      >
                        {copiedFileKey === filename ? (
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {githubUsername.trim() && (
                        <a
                          href={buildGithubDirectNewFileUrl(filename, content)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white transition"
                        >
                          <span>{isFa ? 'ساخت در GitHub' : 'Create on GH'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}

                {/* Main App File Card (src/App.jsx) */}
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/50 to-indigo-950/50 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-emerald-300">src/App.jsx</div>
                    <div className="text-[11px] text-slate-300">
                      {isFa
                        ? '۱) دکمه «کپی کد src/App.jsx» را بزنید  ۲) دکمه «ساخت src/App.jsx در GitHub» را بزنید و آنجا Paste (Ctrl+V) کنید'
                        : '1) Click "Copy src/App.jsx Code"  2) Click "Open src/App.jsx on GH" and Paste (Ctrl+V)'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleCopyFullAppCode}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-300 border border-emerald-500/40 transition"
                    >
                      {copiedAppCode ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{isFa ? 'کد کپی شد!' : 'Code Copied!'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{isFa ? 'کپی کد src/App.jsx' : 'Copy src/App.jsx Code'}</span>
                        </>
                      )}
                    </button>
                    <a
                      href={`https://github.com/${(
                        githubUsername.trim() || 'imanhosseini94-eng'
                      )}/${(
                        githubRepoName || 'project-hub-os'
                      ).trim()}/new/main?filename=${encodeURIComponent('src/App.jsx')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
                    >
                      <span>{isFa ? 'ساخت src/App.jsx در GitHub' : 'Open src/App.jsx on GH'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 4: Vercel Live Hosting Link */}
            <div className="p-3.5 rounded-2xl bg-indigo-950/35 border border-indigo-500/25 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-300">
                {isFa
                  ? 'قدم ۴: پس از ساخت فایل‌ها، مخزن را در Vercel متصل کنید تا لینک دائمی Web App شما آماده شود:'
                  : 'Step 4: Import your GitHub repo into Vercel to launch your permanent live Web App:'}
              </div>
              <a
                href="https://vercel.com/new"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition shrink-0"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{isFa ? 'انتشار رایگان در Vercel' : 'Deploy on Vercel'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* QUICK GUIDE MODAL */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span>{isFa ? 'راهنمای سریع کار با پلتفرم' : 'Quick Platform Guide'}</span>
              </h3>
              <button onClick={() => setShowGuideModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc ps-5">
              <li>
                {isFa
                  ? 'تب ۱ (لیست قیمت‌ها): جستجو در تمام ستون‌های گوگل شیت و فیلتر سریع بر اساس نام تامین‌کننده.'
                  : 'Tab 1 (Master Price List): Search across all sheet columns and filter by supplier.'}
              </li>
              <li>
                {isFa
                  ? 'تب ۲ (آپلود کوتیشن): آپلود PDF/عکس/CSV پیش‌فاکتور، تطبیق هوشمند با کالاهای فعلی و امکان تغییر دستی کالا در صورت اشتباه.'
                  : 'Tab 2 (Upload Quotation): Upload PDF/Image/CSV quotes, auto-match items, and manually override any match.'}
              </li>
              <li>
                {isFa
                  ? 'تب ۴ و ۵ (یادآوری و چت ایجنت): گفتگو با ایجنت خرید برای یافتن کالاهای هر تامین‌کننده و ثبت خودکار یادآوری سفارش‌ها.'
                  : 'Tabs 4 & 5 (Reminders & Agent Chat): Chat with your agent to query suppliers and auto-log order follow-ups.'}
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
