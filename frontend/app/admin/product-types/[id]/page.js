import ProductTypeView from '@/components/admin/catalog/ProductTypeView';
export default async function Page(props) {
  const params = await props.params;
  return <ProductTypeView id={params.id}/>;
}
