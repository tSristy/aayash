import MasterForm from '@/components/admin/catalog/MasterForm';
export default async function Page(props) {
  const params = await props.params;
  return <MasterForm entity="brands" id={params.id}/>;
}
