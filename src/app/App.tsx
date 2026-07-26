import {
  ArrowLeft,
  Check,
  ChefHat,
  LockKeyhole,
  Plus,
  RefreshCw,
  Search,
  ShoppingBasket,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Stepper } from "../components/Stepper";
import { AssetImage } from "../content/AssetImage";
import { primaryCategories, type CatalogRecipe, type PrimaryCategory } from "../content/catalogTypes";
import { aggregateIngredients } from "../features/cart/aggregateIngredients";
import { searchRecipes } from "../features/catalog/search";
import { selectRandomRecipes, type RandomCounts } from "../features/random/selectRandomRecipes";

const defaultMeatTypes = ["鸡", "鸭", "鹅", "猪", "牛", "羊", "兔", "鱼", "虾", "花甲", "蟹", "其他海鲜"];

interface CartItem {
  recipeId: string;
  servings: number;
}

type AppRoute = { page: "catalog" } | { page: "cart" } | { page: "recipe"; id: string };

function readRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#/, "");
  if (hash === "/cart") return { page: "cart" };
  if (hash.startsWith("/recipe/")) return { page: "recipe", id: decodeURIComponent(hash.slice(8)) };
  return { page: "catalog" };
}

function navigate(path: string) {
  window.location.hash = path;
}

function useStoredState<T>(key: string, initial: T, storage: "local" | "session" = "local") {
  const store = storage === "local" ? window.localStorage : window.sessionStorage;
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = store.getItem(key);
      return saved ? JSON.parse(saved) as T : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { store.setItem(key, JSON.stringify(value)); } catch { /* Storage can be disabled. */ }
  }, [key, store, value]);
  return [value, setValue] as const;
}

export interface AppProps {
  recipes?: CatalogRecipe[];
  onLock?: () => void;
}

export function App({ recipes = [], onLock }: AppProps) {
  const [route, setRoute] = useState<AppRoute>(readRoute);
  const [primary, setPrimary] = useStoredState<PrimaryCategory>("family-recipe-primary-v1", "荤菜", "session");
  const [secondary, setSecondary] = useStoredState("family-recipe-secondary-v1", "鸡", "session");
  const [query, setQuery] = useStoredState("family-recipe-query-v1", "", "session");
  const [cart, setCart] = useStoredState<CartItem[]>("family-recipe-cart-v1", []);
  const [shoppingChecked, setShoppingChecked] = useStoredState<string[]>("family-recipe-shopping-v1", []);
  const [randomOpen, setRandomOpen] = useState(false);
  const randomButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const updateRoute = () => setRoute(readRoute());
    window.addEventListener("hashchange", updateRoute);
    return () => window.removeEventListener("hashchange", updateRoute);
  }, []);

  useEffect(() => {
    if (route.page !== "catalog") return;
    const scroll = Number(window.sessionStorage.getItem("family-recipe-scroll-v1") ?? 0);
    if (scroll > 0) window.requestAnimationFrame(() => window.scrollTo({ top: scroll }));
  }, [route.page]);

  useEffect(() => {
    if (recipes.length === 0) return;
    const ids = new Set(recipes.map((recipe) => recipe.id));
    setCart((items) => items
      .filter((item) => ids.has(item.recipeId))
      .map((item) => ({ ...item, servings: Math.min(12, Math.max(1, Math.round(item.servings))) })));
  }, [recipes, setCart]);

  const secondaryOptions = useMemo(() => {
    if (primary === "素菜") return ["全部素菜"];
    if (primary === "荤菜") {
      const found = new Set(recipes.filter((item) => item.primaryCategory === "荤菜").map((item) => item.meatType).filter(Boolean));
      return defaultMeatTypes.filter((item) => found.size === 0 || found.has(item));
    }
    const found = [...new Set(recipes.filter((item) => item.primaryCategory === primary).map((item) => item.secondaryCategory))];
    return found.length ? found : [`全部${primary}`];
  }, [primary, recipes]);

  useEffect(() => {
    if (!secondaryOptions.includes(secondary)) setSecondary(secondaryOptions[0]);
  }, [secondary, secondaryOptions]);

  const visibleRecipes = useMemo(() => {
    const categoryRecipes = recipes.filter((recipe) => {
      if (recipe.primaryCategory !== primary) return false;
      if (primary === "素菜") return true;
      if (primary === "荤菜") return recipe.meatType === secondary;
      return secondary.startsWith("全部") || recipe.secondaryCategory === secondary;
    });
    return searchRecipes(
      categoryRecipes.map((recipe) => ({ ...recipe, ingredientNames: recipe.ingredients.map((item) => item.canonicalName) })),
      query,
    );
  }, [primary, query, recipes, secondary]);

  const detail = route.page === "recipe" ? recipes.find((recipe) => recipe.id === route.id) : undefined;
  const addRecipe = (recipe: CatalogRecipe) => {
    setCart((items) => items.some((item) => item.recipeId === recipe.id) ? items : [...items, { recipeId: recipe.id, servings: recipe.defaultServings }]);
  };

  const openRecipe = (id: string) => {
    if (route.page === "catalog") window.sessionStorage.setItem("family-recipe-scroll-v1", String(window.scrollY));
    navigate(`/recipe/${encodeURIComponent(id)}`);
  };
  const goCatalog = () => navigate("/");
  const closeRandom = () => {
    setRandomOpen(false);
    window.requestAnimationFrame(() => randomButtonRef.current?.focus());
  };

  if (route.page === "recipe") {
    if (!detail) return <main className="empty-route"><p>没有找到这道菜</p><button className="primary-action" type="button" onClick={goCatalog}>返回菜谱</button></main>;
    return <RecipeDetail recipe={detail} onBack={goCatalog} onAdd={() => addRecipe(detail)} inCart={cart.some((item) => item.recipeId === detail.id)} />;
  }

  if (route.page === "cart") {
    return <CartView recipes={recipes} cart={cart} setCart={setCart} checked={shoppingChecked} setChecked={setShoppingChecked} onBack={goCatalog} onOpenRecipe={openRecipe} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <span className="eyebrow">家庭菜谱</span>
          <h1>家里吃什么</h1>
        </div>
        {onLock && <button className="icon-button" type="button" onClick={onLock} aria-label="锁定菜谱"><LockKeyhole size={20} /></button>}
      </header>

      <div className="searchbar">
        <Search size={19} aria-hidden="true" />
        <input type="search" aria-label="搜索菜谱或食材" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索菜名或食材" />
        {query && <button type="button" className="icon-button icon-button--small" aria-label="清除搜索" onClick={() => setQuery("")}><X size={17} /></button>}
      </div>

      <main className="catalog-layout">
        <nav className="primary-nav" aria-label="菜谱分类">
          {primaryCategories.map((item) => (
            <button key={item} type="button" aria-current={primary === item ? "page" : undefined} onClick={() => { setPrimary(item); setSecondary(item === "素菜" ? "全部素菜" : item === "荤菜" ? "鸡" : `全部${item}`); }}>
              {item}
            </button>
          ))}
        </nav>

        <nav className="secondary-nav" aria-label={`${primary}细分`}>
          {secondaryOptions.map((item) => (
            <button key={item} type="button" aria-current={secondary === item ? "page" : undefined} onClick={() => setSecondary(item)}>{item}</button>
          ))}
        </nav>

        <section className="recipe-pane" aria-label="菜品列表" data-testid="recipe-list">
          <div className="recipe-pane__heading">
            <div><span>{secondary}</span><strong>{visibleRecipes.length} 道</strong></div>
            <ChefHat size={22} />
          </div>
          {visibleRecipes.length === 0 ? (
            <div className="empty-state"><ChefHat size={28} /><p>{recipes.length === 0 ? "菜谱正在解锁中" : "这个分类暂时没有菜"}</p></div>
          ) : visibleRecipes.map((recipe) => (
            <article className="recipe-row" key={recipe.id}>
              <button type="button" className="recipe-row__open" onClick={() => openRecipe(recipe.id)} aria-label={`查看${recipe.name}`}>
                <AssetImage src={recipe.coverAsset} alt="" width="112" height="84" loading="lazy" />
                <span><strong>{recipe.name}</strong><small>{recipe.summary}</small></span>
              </button>
              <button type="button" className={`add-button ${cart.some((item) => item.recipeId === recipe.id) ? "is-added" : ""}`} aria-label={`${cart.some((item) => item.recipeId === recipe.id) ? "已加入" : "加入"}${recipe.name}`} onClick={() => addRecipe(recipe)}>
                {cart.some((item) => item.recipeId === recipe.id) ? <Check size={20} /> : <Plus size={20} />}
              </button>
            </article>
          ))}
        </section>
      </main>

      <div className="bottom-actions">
        <button ref={randomButtonRef} type="button" className="secondary-action" onClick={() => setRandomOpen(true)}><Shuffle size={19} />随机选菜</button>
        <button type="button" className="primary-action" onClick={() => navigate("/cart")}><ShoppingBasket size={19} />购物车 <span>{cart.length}</span></button>
      </div>

      {randomOpen && <RandomPicker recipes={recipes} cart={cart} onClose={closeRandom} onAdd={(items) => { items.forEach(addRecipe); closeRandom(); }} />}
    </div>
  );
}

function RecipeDetail({ recipe, onBack, onAdd, inCart }: { recipe: CatalogRecipe; onBack: () => void; onAdd: () => void; inCart: boolean }) {
  return (
    <main className="detail-page">
      <button type="button" className="floating-back" onClick={onBack} aria-label="返回菜谱列表"><ArrowLeft size={22} /></button>
      <AssetImage className="detail-cover" src={recipe.coverAsset} alt={recipe.name} />
      <div className="detail-content">
        <p className="eyebrow">{recipe.secondaryCategory}</p>
        <h1>{recipe.name}</h1>
        <p className="detail-summary">{recipe.summary}</p>
        <button type="button" className="primary-action detail-add" onClick={onAdd} disabled={inCart}>{inCart ? <Check size={19} /> : <Plus size={19} />}{inCart ? "已加入购物车" : "加入购物车"}</button>
        <section><h2>所需材料</h2><ul className="ingredient-list">{recipe.ingredients.map((item, index) => <li key={`${item.canonicalName}-${index}`}><span>{item.name}</span><strong>{item.amount === null ? item.unit : `${formatAmount(item.amount)} ${item.unit}`}</strong></li>)}</ul></section>
        <section><h2>详细步骤</h2><ol className="steps">{recipe.steps.map((step) => <li key={step.order}><span className="step-number">{String(step.order).padStart(2, "0")}</span><p>{step.text}</p>{step.imageAsset && <AssetImage src={step.imageAsset} alt={`步骤 ${step.order}`} loading="lazy" />}</li>)}</ol></section>
        {recipe.tips.length > 0 && <section className="tips"><h2>小贴士</h2>{recipe.tips.map((tip) => <p key={tip}>{tip}</p>)}</section>}
        <footer className="source">收藏来源：<a href={recipe.source.url} target="_blank" rel="noreferrer">{recipe.source.author} · {recipe.source.title}</a></footer>
      </div>
    </main>
  );
}

function CartView({ recipes, cart, setCart, checked, setChecked, onBack, onOpenRecipe }: { recipes: CatalogRecipe[]; cart: CartItem[]; setCart: React.Dispatch<React.SetStateAction<CartItem[]>>; checked: string[]; setChecked: React.Dispatch<React.SetStateAction<string[]>>; onBack: () => void; onOpenRecipe: (id: string) => void }) {
  const [tab, setTab] = useState<"dishes" | "shopping">("dishes");
  const rows = useMemo(() => aggregateIngredients(cart, recipes), [cart, recipes]);
  const selected = cart.flatMap((entry) => { const recipe = recipes.find((item) => item.id === entry.recipeId); return recipe ? [{ entry, recipe }] : []; });
  const groups = [...new Set(rows.map((row) => row.group))];
  const rowKey = (canonicalName: string, unit: string) => `${canonicalName}\u0000${unit}`;
  const checkedSet = new Set(checked);
  useEffect(() => {
    const valid = new Set(rows.map((row) => rowKey(row.canonicalName, row.unit)));
    setChecked((items) => items.filter((item) => valid.has(item)));
  }, [rows, setChecked]);
  const toggleChecked = (key: string) => setChecked((items) => items.includes(key) ? items.filter((item) => item !== key) : [...items, key]);
  const clearAll = () => { setCart([]); setChecked([]); };
  return <main className="cart-page">
    <header className="page-header"><button type="button" className="icon-button" onClick={onBack} aria-label="返回菜谱"><ArrowLeft size={21} /></button><h1>本次菜单</h1><span>{cart.length} 道</span>{cart.length > 0 && <button type="button" className="clear-cart" onClick={clearAll}><Trash2 size={17} />清空</button>}</header>
    <div className="segmented" role="tablist"><button type="button" role="tab" aria-selected={tab === "dishes"} onClick={() => setTab("dishes")}>菜品列表</button><button type="button" role="tab" aria-selected={tab === "shopping"} onClick={() => setTab("shopping")}>采购清单</button></div>
    {tab === "dishes" ? <section className="cart-list">{selected.length === 0 ? <div className="empty-state"><ShoppingBasket size={28} /><p>还没有选菜</p></div> : selected.map(({ entry, recipe }) => <article className="cart-item" key={recipe.id}><button type="button" className="cart-item__name" onClick={() => onOpenRecipe(recipe.id)}><AssetImage src={recipe.coverAsset} alt="" /><span><strong>{recipe.name}</strong><small>默认 {recipe.defaultServings} 人份</small></span></button><Stepper label={`${recipe.name}人份`} value={entry.servings} min={1} max={12} onChange={(servings) => setCart((items) => items.map((item) => item.recipeId === recipe.id ? { ...item, servings } : item))} /><button type="button" className="icon-button danger" aria-label={`删除${recipe.name}`} onClick={() => setCart((items) => items.filter((item) => item.recipeId !== recipe.id))}><Trash2 size={19} /></button></article>)}</section> : <section className="shopping-list">{rows.length === 0 ? <div className="empty-state"><ShoppingBasket size={28} /><p>选菜后会自动汇总食材</p></div> : groups.map((group) => <div className="shopping-group" key={group}><h2>{group}</h2>{rows.filter((row) => row.group === group).map((row) => { const key = rowKey(row.canonicalName, row.unit); return <label key={key}><input type="checkbox" checked={checkedSet.has(key)} onChange={() => toggleChecked(key)} /><span><strong>{row.displayName}</strong><small>{row.recipeNames.join("、")}</small></span><b>{row.amount === null ? row.unit : `${formatAmount(row.amount)} ${row.unit}`}</b></label>; })}</div>)}</section>}
  </main>;
}

function RandomPicker({ recipes, cart, onClose, onAdd }: { recipes: CatalogRecipe[]; cart: CartItem[]; onClose: () => void; onAdd: (items: CatalogRecipe[]) => void }) {
  const [counts, setCounts] = useState<RandomCounts>({ meat: 2, vegetable: 1, soup: 1, dessert: 0, noodle: 0 });
  const availableMeats = [...new Set(recipes.map((item) => item.meatType).filter((item): item is string => Boolean(item)))];
  const [meatTypes, setMeatTypes] = useState(new Set(availableMeats));
  const [result, setResult] = useState<ReturnType<typeof selectRandomRecipes<CatalogRecipe>> | null>(null);
  const invalidMeatScope = counts.meat > 0 && meatTypes.size === 0;
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);
  const updateCount = (key: keyof RandomCounts, value: number) => {
    setCounts((current) => ({ ...current, [key]: value }));
    setResult(null);
  };
  const toggleMeat = (type: string) => {
    setMeatTypes((current) => {
      const next = new Set(current);
      next.has(type) ? next.delete(type) : next.add(type);
      return next;
    });
    setResult(null);
  };
  const generateAll = () => setResult(selectRandomRecipes({ recipes, counts, meatTypes, excludedIds: new Set(cart.map((item) => item.recipeId)) }));
  const replaceOne = (recipe: CatalogRecipe) => {
    if (!result) return;
    const single: RandomCounts = { meat: 0, vegetable: 0, soup: 0, dessert: 0, noodle: 0 };
    if (recipe.primaryCategory === "荤菜") single.meat = 1;
    else if (recipe.primaryCategory === "素菜") single.vegetable = 1;
    else if (recipe.primaryCategory === "汤") single.soup = 1;
    else if (recipe.primaryCategory === "甜品") single.dessert = 1;
    else single.noodle = 1;
    const excludedIds = new Set([...cart.map((item) => item.recipeId), ...result.items.map((item) => item.id)]);
    const replacement = selectRandomRecipes({ recipes, counts: single, meatTypes, excludedIds }).items[0];
    if (replacement) setResult({ ...result, items: result.items.map((item) => item.id === recipe.id ? replacement : item) });
  };
  return <div className="sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="sheet" role="dialog" aria-modal="true" aria-labelledby="random-title"><header><div><span className="eyebrow">按家里人数搭配</span><h2 id="random-title">随机选菜</h2></div><button autoFocus type="button" className="icon-button" onClick={onClose} aria-label="关闭随机选菜"><X size={20} /></button></header><div className="picker-grid"><Stepper label="荤菜总数" value={counts.meat} onChange={(value) => updateCount("meat", value)} /><Stepper label="素菜" value={counts.vegetable} onChange={(value) => updateCount("vegetable", value)} /><Stepper label="汤" value={counts.soup} onChange={(value) => updateCount("soup", value)} /><Stepper label="甜品" value={counts.dessert} onChange={(value) => updateCount("dessert", value)} /><Stepper label="面食" value={counts.noodle} onChange={(value) => updateCount("noodle", value)} /></div><fieldset><legend>荤菜可选范围</legend><div className="meat-options">{availableMeats.map((type) => <label key={type}><input type="checkbox" checked={meatTypes.has(type)} onChange={() => toggleMeat(type)} />{type}</label>)}</div></fieldset>{invalidMeatScope && <p className="picker-error" role="alert">需要至少勾选一种肉类</p>}<button type="button" className="secondary-action full-width" disabled={invalidMeatScope} onClick={generateAll}><Shuffle size={18} />{result ? "换一桌" : "生成一桌菜"}</button>{result && <div className="random-result"><h3>这次吃这些</h3>{result.items.map((item) => <div key={item.id}><span>{item.name}<small>{item.secondaryCategory}</small></span><button type="button" className="icon-button icon-button--small" onClick={() => replaceOne(item)} aria-label={`更换${item.name}`}><RefreshCw size={17} /></button></div>)}{result.shortages.map((item) => <p role="alert" key={item.category}>{item.category}只剩 {item.available} 道可选</p>)}<button type="button" className="primary-action full-width" disabled={result.items.length === 0} onClick={() => onAdd(result.items)}>全部加入购物车</button></div>}</section></div>;
}

function formatAmount(value: number) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}
