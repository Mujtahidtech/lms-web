import { Suspense } from "react";
import { Skeleton } from "@/src/shared/ui";
import { ExamTakePage } from "@/src/pages/exam-attempt";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56 rounded-xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      }
    >
      <ExamTakePage />
    </Suspense>
  );
}
