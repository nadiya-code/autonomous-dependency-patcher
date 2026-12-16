import { Suspense } from "react";
import PageEditor from "@/components/cms/PageEditor";
export default function Page() { return <Suspense fallback={null}><PageEditor /></Suspense>; }
