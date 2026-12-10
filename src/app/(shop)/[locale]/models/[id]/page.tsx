import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { Pager } from "@/components/shop/pager";
import { ProductGrid } from "@/components/shop/product-card";
import { getModel, listAssemblies, listProducts } from "@/lib/shop/catalog";
import { one, shopLocale } from "@/lib/shop/locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/models/[id]">): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const id = Number((await params).id);
  const model = Number.isInteger(id) ? await getModel(id) : null;
  if (!model) return {};
  const title = `${t.model.title} ${model.make} ${model.modelName}`;
  return { title, description: `${title}. ${t.home.heroText}`, alternates: localeAlternates(locale, () => `/models/${id}`) };
}

export default function ModelPage(props: PageProps<"/[locale]/models/[id]">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Model {...props} />
    </Suspense>
  );
}

async function Model({ params, searchParams }: PageProps<"/[locale]/models/[id]">) {
  const { locale, t } = await shopLocale();
  const id = Number((await params).id);
  const sp = await searchParams;
  const asm = one(sp.assembly) || undefined;
  const page = Number(one(sp.page)) || 1;
  const model = Number.isInteger(id) ? await getModel(id) : null;
  if (!model) notFound();
  const [assemblies, list] = await Promise.all([
    listAssemblies(locale, id),
    listProducts(locale, { modelId: id, assemblySlug: asm, page }),
  ]);
  const href = (p: { assembly?: string; page?: number }) => {
    const q = new URLSearchParams();
    if (p.assembly) q.set("assembly", p.assembly);
    if (p.page && p.page > 1) q.set("page", String(p.page));
    const s = q.toString();
    return `/${locale}/models/${id}${s ? `?${s}` : ""}`;
  };
  const current = assemblies.find((a) => a.slug === asm);
  return (
    <div className="space-y-5">
      <Link href={`/${locale}/models`} className="text-sm text-zinc-500 hover:text-brand-700">← {t.model.all}</Link>
      <h1 className="text-2xl font-semibold">{t.model.title} {model.make} {model.modelName}{current && <span className="text-zinc-500"> · {current.name}</span>}</h1>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500">{t.model.byAssembly}</h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <Link href={href({})} className={`rounded-lg border p-3 text-sm ${!asm ? "border-brand-600 bg-brand-50 text-brand-700" : "border-zinc-200 hover:border-brand-600"}`}>
            <div className="font-medium">{t.catalog.allAssemblies}</div>
          </Link>
          {assemblies.filter((a) => a.count > 0).map((a) => (
            <Link key={a.id} href={href({ assembly: a.slug })} className={`rounded-lg border p-3 text-sm ${asm === a.slug ? "border-brand-600 bg-brand-50 text-brand-700" : "border-zinc-200 hover:border-brand-600"}`}>
              <div className="font-medium">{a.name}</div>
              <div className="text-xs text-zinc-500">{a.count} {t.catalog.products}</div>
            </Link>
          ))}
        </div>
      </section>
      <p className="text-sm text-zinc-500">{list.total} {t.catalog.products}</p>
      {list.items.length ? <ProductGrid items={list.items} locale={locale} t={t} /> : <p className="text-zinc-500">{t.catalog.empty}</p>}
      <Pager page={list.page} pages={list.pages} href={(p) => href({ assembly: asm, page: p })} t={t} />
    </div>
  );
}
