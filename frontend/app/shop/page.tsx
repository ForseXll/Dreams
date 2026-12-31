import { catalogPage } from '../../lib/catalogPage';
import Items from '../../components/Items';

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  return (
    <Items
      page={catalogPage(params.page)}
      title="Shop"
      description="Review the full storefront catalog with a consistent page size, clear item counts, and direct access to product details."
    />
  );
}
