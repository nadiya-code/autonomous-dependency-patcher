import { Suspense } from "react";
import SubmissionsList from "@/components/cms/SubmissionsList";
export default function Page() { return <Suspense fallback={null}><SubmissionsList /></Suspense>; }
