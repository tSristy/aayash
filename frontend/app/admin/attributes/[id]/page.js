import AttributeView from '@/components/admin/catalog/AttributeView';
export default async function Page(props) {
  const params = await props.params;
  return <AttributeView id={params.id}/>;
}
