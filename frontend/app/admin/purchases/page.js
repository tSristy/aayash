'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { useDebounced, useFetch } from '@/lib/admin-api';
import { taka, fmtDate } from '@/lib/format';
import { Alert, Badge, Btn, Card, IconBtn, PageHeader, Pagination, SearchBox, Table, Tabs } from '@/components/admin/ui/kit';
import { useAdmin } from '@/components/admin/AdminContext';

export default function Purchases() {
  const router = useRouter();
  const { can } = useAdmin();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const { data, error, loading } = useFetch('/ops/purchases', {
    q: debouncedSearch || undefined,
    status,
    page,
  });

  const open = (id, action = 'view') => {
    router.push(action === 'edit' ? `/admin/purchases/${id}/edit` : `/admin/purchases/${id}`);
  };

  return (
    <>
      <PageHeader
        title="Purchases"
        subtitle="Review supplier purchases, received stock and outstanding amounts."
        actions={
          can('purchases.manage') ? (
            <Link href="/admin/purchases/new">
              <Btn icon="plus">New purchase</Btn>
            </Link>
          ) : null
        }
      />

      <Tabs
        className="mb-3"
        value={status}
        onChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        tabs={[{ value: 'all', label: 'All' }, { value: 'due', label: 'Has due' }]}
      />

      <div className="mb-3">
        <SearchBox
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Reference or supplier"
          className="w-full sm:w-72"
        />
      </div>

      {error && <Alert>{error}</Alert>}

      <Card pad={false}>
        <div className="px-2 pb-2">
          <Table
            loading={loading}
            rows={data?.items}
            onRowClick={(purchase) => open(purchase.id)}
            empty="No purchases yet."
            columns={[
              { label: 'Ref', render: (purchase) => <b>{purchase.ref_no}</b> },
              { label: 'Date', render: (purchase) => fmtDate(purchase.purchase_date) },
              { label: 'Supplier', key: 'supplier' },
              { label: 'Items', key: 'item_count', align: 'right' },
              { label: 'Total', align: 'right', render: (purchase) => taka(purchase.total) },
              { label: 'Paid', align: 'right', render: (purchase) => taka(purchase.paid) },
              {
                label: 'Due',
                align: 'right',
                render: (purchase) => purchase.status === 'received' && purchase.due > 0
                  ? <b className="text-amber-700">{taka(purchase.due)}</b>
                  : '—',
              },
              {
                label: 'Status',
                render: (purchase) => (
                  <Badge tone={purchase.status === 'received' ? 'green' : 'red'}>
                    {purchase.status}
                  </Badge>
                ),
              },
              {
                label: 'Actions',
                align: 'right',
                render: (purchase) => (
                  <div
                    className="flex items-center justify-end gap-1"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <IconBtn
                      icon="eye"
                      label={`View ${purchase.ref_no}`}
                      variant="outline"
                      onClick={() => open(purchase.id)}
                    />
                    {can('purchases.manage') && purchase.status === 'received' && (
                      <IconBtn
                        icon="edit"
                        label={`Edit ${purchase.ref_no}`}
                        variant="outline"
                        onClick={() => open(purchase.id, 'edit')}
                      />
                    )}
                  </div>
                ),
              },
            ]}
          />
          {data && (
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              label="purchases"
              onPage={setPage}
            />
          )}
        </div>
      </Card>
    </>
  );
}
