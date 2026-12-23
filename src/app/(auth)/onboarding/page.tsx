"use client";
import React from "react";
import { useRouter } from "next/navigation";
import { OnboardingScreen } from "@/components/views/OnboardingScreen";
import { useAuth } from "@/hooks/useStore";
import {
  fetchRecommendedRoadmaps,
  fetchUserInfo,
  InfoFetchResponse,
  RecommendProps,
} from "@/services/authService";

export default function OnboardingPage() {
  const { authInfo, isAuthenticated } = useAuth();
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    if (mounted && !isAuthenticated) {
      router.replace("/login");
    }
  }, [mounted, isAuthenticated, router]);

  React.useEffect(() => {
    setMounted(true);
    const tempPw = sessionStorage.getItem("onboarding_temp_pw");
    if (tempPw) {
      sessionStorage.removeItem("onboarding_temp_pw");
      setPassword(tempPw);
    }
  }, []);

  const handleInfoFetch = async (): Promise<InfoFetchResponse> => {
    // 종합정보시스템에서 사용자 정보 가져오기 (비밀번호 필요)
    if (!authInfo || !password) {
      return {
        success: false,
        message: "학사 정보를 연동하려면 다시 로그인해 주세요.",
        requiresLogin: true,
      };
    }
    const result = await fetchUserInfo(authInfo.userId, password);
    if (result.success) {
      setPassword("");
    }
    return result;
  };

  const handleRecommendRoadmaps = async (recommandProps: RecommendProps): Promise<boolean> => {
    try {
      const result = await fetchRecommendedRoadmaps(recommandProps);
      if (result) {
        return true;
      } else {
        return false;
      }
    } catch (error) {
      console.error("추천 로드맵 가져오기 실패:", error);
      return false;
    }
  };

  const handleOnComplete = () => {
    router.push("/roadmap");
  };

  if (!mounted || !authInfo) return null;
  return (
    <OnboardingScreen
      authInfo={authInfo}
      onInfoFetch={handleInfoFetch}
      onRecommendRoadmaps={handleRecommendRoadmaps}
      onComplete={handleOnComplete}
    />
  );
}
