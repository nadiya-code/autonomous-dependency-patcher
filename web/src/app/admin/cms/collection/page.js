import { Suspense } from "react";
import CollectionManager from "@/components/cms/CollectionManager";
export default function Page() { return <Suspense fallback={null}><CollectionManager /></Suspense>; }
