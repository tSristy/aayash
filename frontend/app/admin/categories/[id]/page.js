import MasterView from '@/components/admin/catalog/MasterView';
export default async function Page(props) {
  const params = await props.params;
  return <MasterView entity="categories" id={params.id}/>;
}
