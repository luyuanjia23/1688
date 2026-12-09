"use client";

import { useEffect, useState } from "react";
import {
  ArrowDownWideNarrow, ArrowRight, AudioLines, Box, Check, ChevronLeft, ChevronRight, CircleHelp,
  ClipboardCheck, Database, Layers3, ListFilter, Plus, Rocket, ScanSearch, Search, Settings2, Sparkles, Store, X,
} from "lucide-react";
import {
  collectProducts, createCandidates, currency, dateTime, initialWorkspace, progress, replyCount,
  sendRound, stages, syncReplies, type Product, type Workspace,
} from "@/lib/workspace";
import { CollectionForm, SettingsForm, TemplateForm } from "./configuration";
import { SourcingDetail } from "./sourcing-detail";
import { Empty, Overlay, Pill, ProductIdentity } from "./ui";
import { LaunchPanel, PricingPanel, ReviewPanel } from "./workflow-forms";

const STORAGE_KEY = "zegu-sourcing-workspace-v1";
const PAGE_SIZE = 6;
const stageIcons = [Database, ClipboardCheck, ScanSearch, AudioLines, Rocket];
const shortStageLabels = ["采集", "选款", "找款", "定价", "上新"];
const progressLabels = ["找到候选", "选定货源", "同款核对", "启动上新"];
const filters = ["全部商品", "待选定", "待核对", "待启动", "已启动"] as const;
type Filter = (typeof filters)[number];
type Panel = { kind: "template" | "settings" | "collection" | "help" } | { kind: "detail" | "review" | "pricing" | "launch"; id: string };

function inStage(product: Product, stage: number) {
  switch (stage) {
    case 0: return product.stage === "collect";
    case 1: return product.stage === "review" || product.stage === "rejected";
    case 2: return product.stage === "sourcing" || product.stage === "launched";
    case 3: return Boolean(product.checked);
    case 4: return Boolean(product.pricing?.confirmed);
    default: return false;
  }
}

function statusFilter(product: Product): Filter {
  if (product.launch) return "已启动";
  if (product.checked) return "待启动";
  if (product.selected) return "待核对";
  return "待选定";
}

export function WorkspaceApp() {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [stage, setStage] = useState(2);
  const [filter, setFilter] = useState<Filter>("全部商品");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reverse, setReverse] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Workspace;
        if (parsed.version === 1 && Array.isArray(parsed.products)) setWorkspace(syncReplies(parsed, Date.now()));
      }
    } catch {
      setStorageAvailable(false);
    }
    setNow(Date.now());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const serialized = JSON.stringify(workspace);
      if (localStorage.getItem(STORAGE_KEY) !== serialized) localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      setStorageAvailable(false);
    }
  }, [ready, workspace]);

  useEffect(() => {
    function updateFromOtherTab(event: StorageEvent) {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as Workspace;
        if (parsed.version === 1 && Array.isArray(parsed.products)) setWorkspace(syncReplies(parsed, Date.now()));
      } catch {
        return;
      }
    }
    window.addEventListener("storage", updateFromOtherTab);
    return () => window.removeEventListener("storage", updateFromOtherTab);
  }, []);

  const hasPending = workspace.products.some(product => product.suppliers.some(supplier => supplier.pending));
  useEffect(() => {
    const timer = window.setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (hasPending) setWorkspace(current => syncReplies(current, at));
    }, hasPending ? 500 : 30_000);
    return () => window.clearInterval(timer);
  }, [hasPending]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (message: string) => setToast({ message, id: Date.now() });
  const changeStage = (index: number) => {
    setStage(index); setFilter("全部商品"); setQuery(""); setPage(1); setReverse(false);
    window.scrollTo(0, 0);
  };
  const updateProduct = (id: string, change: (product: Product) => Product) =>
    setWorkspace(current => ({ ...current, products: current.products.map(product => product.id === id ? change(product) : product) }));

  const sourcing = workspace.products.filter(product => inStage(product, 2));
  const stageProducts = stage === 2 ? sourcing : workspace.products.filter(product => inStage(product, stage));
  const filtered = stageProducts.filter(product => {
    const matchesQuery = `${product.name} ${product.asin} ${product.category}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesQuery && (stage !== 2 || filter === "全部商品" || statusFilter(product) === filter);
  });
  if (reverse) filtered.reverse();
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const active = panel && "id" in panel ? workspace.products.find(product => product.id === panel.id) : undefined;
  const previewProduct = sourcing[0] ?? workspace.products[0];
  const close = () => setPanel(null);

  return <div className="app-frame">
    <aside className="sidebar" aria-label="主导航">
      <div className="brand">
        <div className="brand-mark"><Layers3 size={23} strokeWidth={2.2} /></div>
        <div><strong>泽谷</strong><span>业务中心</span></div>
      </div>
      <div className="sidebar-workflow">
        <div className="workspace-label"><Box size={16} /> 精铺选品</div>
        <nav aria-label="选品流程">
          {stages.map((item, index) => {
            const Icon = stageIcons[index];
            const count = workspace.products.filter(product => inStage(product, index)).length;
            return <button className={`nav-link ${stage === index ? "nav-active" : ""}`} key={item} aria-label={item} title={item} aria-current={stage === index ? "page" : undefined} onClick={() => changeStage(index)}>
              <Icon size={17} /><span className="nav-full">{item}</span><span className="nav-short">{shortStageLabels[index]}</span><small>{count}</small>
            </button>;
          })}
        </nav>
      </div>
      <div className="sidebar-bottom">
        <button className="nav-link" aria-label="找款配置" title="找款配置" onClick={() => setPanel({ kind: "settings" })}><Settings2 size={17} /><span className="nav-full">找款配置</span><span className="nav-short">配置</span></button>
        <div className="workspace-footer">
          <div className="workspace-avatar"><Box size={16} /></div>
          <div><strong>本地工作区</strong><span>{storageAvailable ? "当前设备保存" : "本地存储不可用"}</span></div>
        </div>
      </div>
    </aside>

    <div className="surface">
      <header className="topbar">
        <div className="breadcrumb">
          <span>精铺选品</span><ChevronRight size={13} /><strong>{stages[stage]}</strong>
        </div>
        <div className="top-actions">
          <Pill tone="neutral" dot>模拟数据</Pill>
          <button className="icon-button help-button" aria-label="工作台帮助" onClick={() => setPanel({ kind: "help" })}><CircleHelp size={19} /></button>
        </div>
      </header>
      <main className="main-content">
        <div className="page-heading">
          <div>
            <h1>{stages[stage]}</h1>
            <p>{["采集亚马逊候选商品并按模板初筛", "查看 AI 分析并确认待找款商品", "管理候选货源、AI 询价与同款核对", "测算单件利润并确认售价", "分配店铺与运营，跟进商品上架"][stage]}</p>
          </div>
          <div className="heading-actions">
            {stage === 2 && <>
              <button className="button secondary" onClick={() => setPanel({ kind: "settings" })}><Settings2 size={16} />找款配置</button>
              <button className="button primary" onClick={() => setPanel({ kind: "template" })}><Sparkles size={16} />询价模板</button>
            </>}
            {stage === 0 && <>
              <button className="button secondary" onClick={() => setPanel({ kind: "collection" })}><Settings2 size={16} />采集模板</button>
              <button className="button primary" onClick={() => {
                const next = collectProducts(workspace);
                setWorkspace(next); setPage(1);
                const count = next.products.length - workspace.products.length;
                notify(count ? `已采集 ${count} 款符合初筛条件的商品` : "本轮没有符合初筛条件的商品");
              }}><Plus size={17} />运行采集</button>
            </>}
            {stage === 3 && <button className="button secondary" onClick={() => setPanel({ kind: "settings" })}><Settings2 size={16} />利润率配置</button>}
          </div>
        </div>

        {stage === 2 && <Overview products={sourcing} automatic={workspace.template.auto} />}

        <section className="list-section" aria-labelledby="product-list-title">
          <div className="list-heading">
            <div><h2 id="product-list-title">{["采集列表", "自审列表", "找款列表", "定价列表", "上新列表"][stage]}</h2><span className="list-count">{stageProducts.length} 款商品</span></div>
            {stage === 2 && <div className="progress-legend" aria-label="找款进度图例">
              {progressLabels.map(label => <span key={label}><i />{label}</span>)}
            </div>}
          </div>
          <div className="listing">
            <div className="list-toolbar">
              {stage === 2 ? <div className="filter-group" aria-label="找款状态">
                {filters.map(item => <button key={item} aria-pressed={filter === item} onClick={() => { setFilter(item); setPage(1); }}>
                  {item}{item === "全部商品" && <span>{stageProducts.length}</span>}
                </button>)}
              </div> : <div className="simple-toolbar"><ListFilter size={17} /> 商品列表</div>}
              <div className="toolbar-tools">
                <label className="search"><Search size={16} /><input value={query} placeholder="搜索商品或 ASIN" aria-label="搜索商品或 ASIN" onChange={event => { setQuery(event.target.value); setPage(1); }} />
                  {query && <button aria-label="清空搜索" className="search-clear" onClick={() => { setQuery(""); setPage(1); }}><X size={14} /></button>}
                </label>
                <button className="icon-button sort-button" aria-pressed={reverse} aria-label="切换商品顺序" title="切换商品顺序" onClick={() => { setReverse(current => !current); setPage(1); }}><ArrowDownWideNarrow size={17} /></button>
              </div>
            </div>
            {shown.length ? stage === 2 ? <SourcingList products={shown} onOpen={product => setPanel({ kind: "detail", id: product.id })} /> : <div className="stage-list">
              {shown.map(product => <div className="stage-row" key={product.id}>
                <ProductIdentity product={product} />
                <div className="stage-row-meta">
                  {stage < 2 ? <><span>参考售价 <strong>${product.price.toFixed(2)}</strong></span><span>月销量 <strong>{product.sales}</strong></span><Pill>{product.source}</Pill></> :
                    stage === 3 ? <><Pill dot tone={product.pricing?.confirmed ? "green" : "amber"}>{product.pricing?.confirmed ? "售价已确认" : "待定价"}</Pill>
                      {product.pricing && <span>售价 <strong>{currency(product.pricing.sale)}</strong></span>}</> :
                      <><Pill dot tone={product.launch ? "green" : "blue"}>{product.launch ? "已启动" : "待分配"}</Pill>{product.launch && <span>{product.launch.store} · {product.launch.owner}</span>}</>}
                </div>
                {stage === 0 && <button className="button secondary small" onClick={() => {
                  updateProduct(product.id, value => ({ ...value, stage: "review" }));
                  notify("已移入选款确认");
                }}>送审</button>}
                {stage === 1 && (product.stage === "rejected" ? <button className="button secondary small" onClick={() => {
                  updateProduct(product.id, value => ({ ...value, stage: "review" }));
                  notify("已恢复待自审");
                }}>恢复自审</button> : <button className="button soft small" onClick={() => setPanel({ kind: "review", id: product.id })}>查看分析</button>)}
                {stage === 3 && <button className="button soft small" onClick={() => setPanel({ kind: "pricing", id: product.id })}>{product.launch ? "查看定价" : "利润定价"}</button>}
                {stage === 4 && <button className="button soft small" onClick={() => setPanel({ kind: "launch", id: product.id })}>{product.launch ? "查看进度" : "启动上新"}</button>}
              </div>)}
            </div> : <Empty detail={query || filter !== "全部商品" ? "调整搜索或筛选条件后重试。" : "上一步完成的商品会出现在这里。"}>{query || filter !== "全部商品" ? "没有匹配的商品" : "暂无商品"}</Empty>}
            <div className="list-footer">
              <span>{filtered.length ? `显示 ${(currentPage - 1) * PAGE_SIZE + 1}–${(currentPage - 1) * PAGE_SIZE + shown.length} 项，共 ${filtered.length} 项` : "0 项"}</span>
              <div className="pagination" aria-label="分页">
                <button className="icon-button" aria-label="上一页" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>
                <span aria-current="page">{currentPage}</span>
                <button className="icon-button" aria-label="下一页" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>

    {panel?.kind === "template" && <Overlay title="AI 询价模板" onClose={close}>
      <TemplateForm initial={workspace.template} product={previewProduct} settings={workspace.settings} onSave={template => {
        setWorkspace(current => ({ ...current, template })); close(); notify("询价模板已保存");
      }} />
    </Overlay>}
    {panel?.kind === "settings" && <Overlay title="找款配置" onClose={close}>
      <SettingsForm initial={workspace.settings} onSave={settings => {
        setWorkspace(current => ({ ...current, settings })); close(); notify("找款配置已保存");
      }} />
    </Overlay>}
    {panel?.kind === "collection" && <Overlay title="采集模板" onClose={close}>
      <CollectionForm initial={workspace.collection} onSave={collection => {
        setWorkspace(current => ({ ...current, collection })); close(); notify("采集模板已保存");
      }} />
    </Overlay>}
    {panel?.kind === "help" && <Overlay title="工作台说明" onClose={close}>
      <div className="form-stack help-content">
        <p>采集初筛 → 选款确认 → 1688 找款 → 利润定价 → 启动上新</p>
        <p>当前使用模拟的亚马逊、1688 与供应商回复。数据保存在当前浏览器，询价操作只生成模拟记录。</p>
        <p>运营负责选定货源、核对商品与确认售价。核对通过后结束询价。</p>
      </div>
    </Overlay>}
    {panel?.kind === "detail" && active && <SourcingDetail key={active.id} product={active} workspace={workspace} now={now} onClose={close} notify={notify}
      save={change => updateProduct(active.id, change)} onPrice={() => { changeStage(3); setPanel({ kind: "pricing", id: active.id }); }} />}
    {panel?.kind === "review" && active && <Overlay title="选款确认" onClose={close}>
      <ReviewPanel product={active} settings={workspace.settings} onDecide={approved => {
        if (!approved) { updateProduct(active.id, product => ({ ...product, stage: "rejected" })); close(); notify("选款已驳回"); return; }
        const at = Date.now();
        setWorkspace(current => {
          const product = current.products.find(item => item.id === active.id);
          if (!product || product.stage !== "review") return current;
          const sourced: Product = { ...product, stage: "sourcing", suppliers: createCandidates(product, current.settings.limit) };
          const next = current.template.auto ? sendRound(sourced, current.template, current.settings, at) : sourced;
          return { ...current, products: [next, ...current.products.filter(item => item.id !== product.id)] };
        });
        changeStage(2); setPanel({ kind: "detail", id: active.id });
        notify(workspace.template.auto ? "已找款并发起首轮模拟询价" : "已找到模拟候选货源");
      }} />
    </Overlay>}
    {panel?.kind === "pricing" && active && <Overlay title="利润定价" onClose={close}>
      <PricingPanel product={active} settings={workspace.settings} onConfirm={pricing => {
        updateProduct(active.id, product => ({ ...product, pricing }));
        changeStage(4); setPanel({ kind: "launch", id: active.id }); notify("售价已确认");
      }} />
    </Overlay>}
    {panel?.kind === "launch" && active && <Overlay title="启动上新" onClose={close}>
      <LaunchPanel product={active} onLaunch={(store, owner) => {
        updateProduct(active.id, product => ({ ...product, stage: "launched", launch: { store, owner, step: 0 } }));
        notify("已启动上新，进入 SKU 建档");
      }} onAdvance={() => {
        updateProduct(active.id, product => product.launch ? { ...product, launch: { ...product.launch, step: Math.min(3, product.launch.step + 1) } } : product);
        notify("上新进度已更新");
      }} />
    </Overlay>}
    {toast && !panel && <div className="toast" role="status" key={toast.id}><Check size={17} />{toast.message}</div>}
    {toast && panel && <div className="sr-only" role="status" key={toast.id}>{toast.message}</div>}
  </div>;
}

function Overview({ products, automatic }: { products: Product[]; automatic: boolean }) {
  const total = products.reduce((sum, product) => sum + product.suppliers.length, 0);
  const replied = products.reduce((sum, product) => sum + replyCount(product), 0);
  const latest = Math.max(0, ...products.map(product => product.firstRoundAt ?? 0));
  const round = Math.max(0, ...products.map(product => product.round));
  const metrics = [
    { label: "候选货源", value: total, suffix: "家" },
    { label: "已回复", value: replied, suffix: "家" },
    { label: "未回复", value: total - replied, suffix: "家" },
    { label: "回复率", value: total ? Math.round(replied / total * 100) : 0, suffix: "%" },
  ];
  return <section className="overview" aria-label="AI 询价总览">
    <div className="hero-grid" aria-hidden="true" />
    <div className="hero-decoration" aria-hidden="true">
      <div className="hero-orbit orbit-outer" /><div className="hero-orbit orbit-inner" />
      <div className="orb orb-one" /><div className="orb orb-two" /><div className="orb orb-three" />
      <div className="hero-tile tile-back"><Store size={32} strokeWidth={1.25} /></div>
      <div className="hero-tile tile-front"><Sparkles size={43} strokeWidth={1.4} /><span /><i /></div>
      <div className="hero-tile tile-small"><Check size={22} strokeWidth={1.7} /></div>
    </div>
    <div className="overview-content">
      <div className="overview-heading">
        <div className="hero-icon"><Sparkles size={17} /></div>
        <h2>AI 询价总览</h2>
        <span className={`hero-status ${automatic ? "" : "manual"}`}><i />{automatic ? "自动询价已开启" : "手动询价"}</span>
      </div>
      <p>{round ? `当前最高第 ${round} 轮 · 最近首轮 ${dateTime(latest)}` : "尚未发起询价"}</p>
      <dl className="overview-metrics">
        {metrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}<span>{metric.suffix}</span></dd></div>)}
      </dl>
    </div>
  </section>;
}

function SourcingList({ products, onOpen }: { products: Product[]; onOpen: (product: Product) => void }) {
  return <>
    <table className="sourcing-table">
      <colgroup><col className="product-col" /><col className="supplier-col" /><col className="inquiry-col" /><col className="progress-col" /><col className="action-col" /></colgroup>
      <thead><tr><th scope="col">商品</th><th scope="col">候选货源</th><th scope="col">AI 询价</th><th scope="col">找款进度</th><th scope="col" className="align-right">操作</th></tr></thead>
      <tbody>{products.map(product => <tr key={product.id}>
        <td><ProductIdentity product={product} /></td>
        <td><div className="supplier-count"><Store size={15} /><strong>{product.suppliers.length}</strong><span>家</span></div></td>
        <td><InquiryStatus product={product} /></td>
        <td><ProductProgress product={product} /></td>
        <td className="align-right"><button className="button table-button" onClick={() => onOpen(product)}>查看货源 <ChevronRight size={14} /></button></td>
      </tr>)}</tbody>
    </table>
    <div className="mobile-products">{products.map(product => <article className="mobile-product" key={product.id}>
      <div className="mobile-product-head"><ProductIdentity product={product} /><button className="icon-button mobile-open" aria-label={`查看 ${product.name} 的货源`} onClick={() => onOpen(product)}><ArrowRight size={17} /></button></div>
      <div className="mobile-product-meta">
        <div><span className="mobile-field-name">候选货源</span><span>{product.suppliers.length} 家</span></div>
        <div><span className="mobile-field-name">AI 询价</span><InquiryStatus product={product} /></div>
        <div><span className="mobile-field-name">找款进度</span><ProductProgress product={product} /></div>
      </div>
    </article>)}</div>
  </>;
}

function InquiryStatus({ product }: { product: Product }) {
  const replied = replyCount(product);
  const total = product.suppliers.length;
  return <div className="inquiry-status">
    <Pill dot tone={!product.round ? "neutral" : !replied ? "amber" : replied === total ? "green" : "blue"}>
      {!product.round ? "待询价" : !replied ? "待回复" : `${replied}/${total} 已回复`}
    </Pill>
    {product.round > 0 && <span className="round-label">第 {product.round} 轮</span>}
  </div>;
}

function ProductProgress({ product }: { product: Product }) {
  const count = progress(product);
  const current = count ? progressLabels[count - 1] : "待找款";
  return <div className="product-progress" aria-label={`已完成 ${count} / 4 步，${current}`}>
    <div className="progress-bars" aria-hidden="true">{progressLabels.map((label, index) => <span key={label} title={label} className={index < count ? "complete" : ""} />)}</div>
    <span>{count === 4 ? "已启动" : count === 3 ? "核对通过" : count === 2 ? "已选定" : count === 1 ? "已找到候选" : "待找款"}</span>
  </div>;
}
