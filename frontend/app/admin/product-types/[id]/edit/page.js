import ProductTypeForm from '@/components/admin/catalog/ProductTypeForm';
export default async function Page(props) {
  const params = await props.params;
  return <ProductTypeForm id={params.id}/>;
}
