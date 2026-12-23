"use client";

import React from "react";
import { GraduationAudit } from "@/components/planner/GraduationAudit";
import Link from "next/link";
import { GraduationView } from "@/components/views/GraduationView";
import { useAuth } from "@/hooks/useStore";
import { useGraduation } from "@/hooks/useData";
import { putGraduationCertification } from "@/services/modifyService";

export function GraduationPageClient() {
  const { authInfo } = useAuth();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const { data: graduation, isLoading, error, refetch } = useGraduation(authInfo);
  if (!mounted || isLoading)
    return <p className="p-8 text-slate-600">졸업요건을 불러오는 중입니다.</p>;
  if (!authInfo || error?.message.includes("로그인"))
    return (
      <Link href="/login" className="block p-8 text-blue-700">
        로그인하고 졸업요건 보기 →
      </Link>
    );
  if (error || !graduation?.audit)
    return (
      <p role="alert" className="p-8 text-slate-700">
        졸업요건을 불러오지 못했습니다.{" "}
        <button onClick={() => refetch()} className="underline">
          다시 시도
        </button>
      </p>
    );
  return (
    <div className="max-w-5xl mx-auto text-slate-900 p-4 md:p-7">
      <GraduationAudit
        key={authInfo.userId + "-" + graduation.version}
        version={graduation.version}
        audit={graduation.audit}
        token={authInfo.token}
        reload={refetch}
      />
      <details className="bg-white border border-slate-200 mt-5 rounded-xl p-4">
        <summary className="cursor-pointer font-semibold">
          기존 학점 시뮬레이션과 개인 인증 메모
        </summary>
        <p className="text-sm text-slate-600 my-3">
          시뮬레이션과 메모는 위의 졸업요건 판정에 포함되지 않습니다.
        </p>
        <GraduationView
          graduationInfo={graduation}
          onCertificationChange={async (type, isCompleted) => {
            const result = await putGraduationCertification(type, authInfo.token, isCompleted);
            await refetch();
            return result;
          }}
        />
      </details>
    </div>
  );
}
