import { catalogPage } from '../lib/catalogPage';
import Items from '../components/Items';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  return (
    <Items
      page={catalogPage(params.page)}
      title="Latest Items"
      description="Browse the current catalog, review product details, and move through the storefront a page at a time."
    />
  );
}
