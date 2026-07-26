import {
  ArrowLeft,
  Check,
  ChefHat,
  LockKeyhole,
  Plus,
  Search,
  ShoppingBasket,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Stepper } from "../components/Stepper";
import { AssetImage } from "../content/AssetImage";
import type { CatalogRecipe, PrimaryCategory } from "../content/catalogTypes";
import { aggregateIngredients } from "../features/cart/aggregateIngredients";
import { searchRecipes } from "../features/catalog/search";
import { selectRandomRecipes, type RandomCounts } from "../features/random/selectRandomRecipes";

const primaryCategories: PrimaryCategory[] = ["素菜", "荤菜", "甜品", "面食", "汤"];
const defaultMeatTypes = ["鸡", "鸭", "鹅", "猪", "牛", "羊", "兔", "鱼", "虾", "花甲", "蟹", "其他海鲜"];

interface CartItem {
  recipeId: string;
  servings: number;
}

export interface AppProps {
  recipes?: CatalogRecipe[];
  onLock?: () => void;
}

export function App({ recipes = [], onLock }: AppProps) {
  const [primary, setPrimary] = useState<PrimaryCategory>("荤菜");
  const [secondary, setSecondary] = useState("鸡");
  const [query, setQuery] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [randomOpen, setRandomOpen] = useState(false);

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

  const detail = detailId ? recipes.find((recipe) => recipe.id === detailId) : undefined;
  const addRecipe = (recipe: CatalogRecipe) => {
    setCart((items) => items.some((item) => item.recipeId === recipe.id) ? items : [...items, { recipeId: recipe.id, servings: recipe.defaultServings }]);
  };

  if (detail) {
    return <RecipeDetail recipe={detail} onBack={() => setDetailId(null)} onAdd={() => addRecipe(detail)} inCart={cart.some((item) => item.recipeId === detail.id)} />;
  }

  if (cartOpen) {
    return <CartView recipes={recipes} cart={cart} setCart={setCart} onBack={() => setCartOpen(false)} onOpenRecipe={(id) => { setCartOpen(false); setDetailId(id); }} />;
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
              <button type="button" className="recipe-row__open" onClick={() => setDetailId(recipe.id)} aria-label={`查看${recipe.name}`}>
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
        <button type="button" className="secondary-action" onClick={() => setRandomOpen(true)}><Shuffle size={19} />随机选菜</button>
        <button type="button" className="primary-action" onClick={() => setCartOpen(true)}><ShoppingBasket size={19} />购物车 <span>{cart.length}</span></button>
      </div>

      {randomOpen && <RandomPicker recipes={recipes} cart={cart} onClose={() => setRandomOpen(false)} onAdd={(items) => { items.forEach(addRecipe); setRandomOpen(false); }} />}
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

function CartView({ recipes, cart, setCart, onBack, onOpenRecipe }: { recipes: CatalogRecipe[]; cart: CartItem[]; setCart: React.Dispatch<React.SetStateAction<CartItem[]>>; onBack: () => void; onOpenRecipe: (id: string) => void }) {
  const [tab, setTab] = useState<"dishes" | "shopping">("dishes");
  const rows = aggregateIngredients(cart, recipes);
  const selected = cart.flatMap((entry) => { const recipe = recipes.find((item) => item.id === entry.recipeId); return recipe ? [{ entry, recipe }] : []; });
  return <main className="cart-page">
    <header className="page-header"><button type="button" className="icon-button" onClick={onBack} aria-label="返回菜谱"><ArrowLeft size={21} /></button><h1>本次菜单</h1><span>{cart.length} 道</span></header>
    <div className="segmented" role="tablist"><button type="button" role="tab" aria-selected={tab === "dishes"} onClick={() => setTab("dishes")}>菜品列表</button><button type="button" role="tab" aria-selected={tab === "shopping"} onClick={() => setTab("shopping")}>采购清单</button></div>
    {tab === "dishes" ? <section className="cart-list">{selected.length === 0 ? <div className="empty-state"><ShoppingBasket size={28} /><p>还没有选菜</p></div> : selected.map(({ entry, recipe }) => <article className="cart-item" key={recipe.id}><button type="button" className="cart-item__name" onClick={() => onOpenRecipe(recipe.id)}><AssetImage src={recipe.coverAsset} alt="" /><span><strong>{recipe.name}</strong><small>默认 {recipe.defaultServings} 人份</small></span></button><Stepper label={`${recipe.name}人份`} value={entry.servings} min={1} max={12} onChange={(servings) => setCart((items) => items.map((item) => item.recipeId === recipe.id ? { ...item, servings } : item))} /><button type="button" className="icon-button danger" aria-label={`删除${recipe.name}`} onClick={() => setCart((items) => items.filter((item) => item.recipeId !== recipe.id))}><Trash2 size={19} /></button></article>)}</section> : <section className="shopping-list">{rows.map((row, index) => <label key={`${row.canonicalName}-${row.unit}-${index}`}><input type="checkbox" /><span><strong>{row.displayName}</strong><small>{row.recipeNames.join("、")}</small></span><b>{row.amount === null ? row.unit : `${formatAmount(row.amount)} ${row.unit}`}</b></label>)}</section>}
  </main>;
}

function RandomPicker({ recipes, cart, onClose, onAdd }: { recipes: CatalogRecipe[]; cart: CartItem[]; onClose: () => void; onAdd: (items: CatalogRecipe[]) => void }) {
  const [counts, setCounts] = useState<RandomCounts>({ meat: 2, vegetable: 1, soup: 1, dessert: 0, noodle: 0 });
  const availableMeats = [...new Set(recipes.map((item) => item.meatType).filter((item): item is string => Boolean(item)))];
  const [meatTypes, setMeatTypes] = useState(new Set(availableMeats));
  const [result, setResult] = useState<ReturnType<typeof selectRandomRecipes<CatalogRecipe>> | null>(null);
  const updateCount = (key: keyof RandomCounts, value: number) => setCounts((current) => ({ ...current, [key]: value }));
  return <div className="sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="sheet" role="dialog" aria-modal="true" aria-labelledby="random-title"><header><div><span className="eyebrow">按家里人数搭配</span><h2 id="random-title">随机选菜</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="关闭随机选菜"><X size={20} /></button></header><div className="picker-grid"><Stepper label="荤菜总数" value={counts.meat} onChange={(value) => updateCount("meat", value)} /><Stepper label="素菜" value={counts.vegetable} onChange={(value) => updateCount("vegetable", value)} /><Stepper label="汤" value={counts.soup} onChange={(value) => updateCount("soup", value)} /><Stepper label="甜品" value={counts.dessert} onChange={(value) => updateCount("dessert", value)} /><Stepper label="面食" value={counts.noodle} onChange={(value) => updateCount("noodle", value)} /></div><fieldset><legend>荤菜可选范围</legend><div className="meat-options">{availableMeats.map((type) => <label key={type}><input type="checkbox" checked={meatTypes.has(type)} onChange={() => setMeatTypes((current) => { const next = new Set(current); next.has(type) ? next.delete(type) : next.add(type); return next; })} />{type}</label>)}</div></fieldset><button type="button" className="secondary-action full-width" onClick={() => setResult(selectRandomRecipes({ recipes, counts, meatTypes, excludedIds: new Set(cart.map((item) => item.recipeId)) }))}><Shuffle size={18} />生成一桌菜</button>{result && <div className="random-result"><h3>这次吃这些</h3>{result.items.map((item) => <div key={item.id}><span>{item.name}</span><small>{item.secondaryCategory}</small></div>)}{result.shortages.map((item) => <p role="alert" key={item.category}>{item.category}只剩 {item.available} 道可选</p>)}<button type="button" className="primary-action full-width" disabled={result.items.length === 0} onClick={() => onAdd(result.items)}>全部加入购物车</button></div>}</section></div>;
}

function formatAmount(value: number) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}
