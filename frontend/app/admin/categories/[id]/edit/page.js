import MasterForm from '@/components/admin/catalog/MasterForm';
export default async function Page(props) {
  const params = await props.params;
  return <MasterForm entity="categories" id={params.id}/>;
}
