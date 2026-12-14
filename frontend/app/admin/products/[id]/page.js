import ProductView from '@/components/admin/catalog/ProductView';
export default async function Page(props) {
  const params = await props.params;
  return <ProductView id={params.id}/>;
}
