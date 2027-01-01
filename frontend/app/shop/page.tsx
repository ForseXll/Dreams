import { catalogPage } from '../../lib/catalogPage';
import Items from '../../components/Items';

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  return <Items page={catalogPage(params.page)} title="Shop" />;
}
