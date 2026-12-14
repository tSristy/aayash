import ProductWizard from '@/components/admin/catalog/ProductWizard';
export default async function Page(props) {
  const params = await props.params;
  return <ProductWizard id={params.id}/>;
}
