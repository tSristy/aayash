'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
// Old address: the lists now live inside Attributes.
export default function Moved() { const r = useRouter(); useEffect(() => { r.replace('/admin/attributes?tab=variants'); }, [r]); return null; }
