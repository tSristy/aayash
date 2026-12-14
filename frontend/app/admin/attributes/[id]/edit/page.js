import AttributeForm from '@/components/admin/catalog/AttributeForm';
export default async function Page(props) {
  const params = await props.params;
  return <AttributeForm id={params.id}/>;
}
