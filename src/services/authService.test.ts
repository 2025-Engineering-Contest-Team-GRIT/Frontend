/** @jest-environment node */

import { fetchUserInfo } from "./authService";

afterEach(() => jest.restoreAllMocks());

it("returns the portal block message to onboarding", async () => {
  const message = "한성대 종합정보시스템이 보안 정책에 따라 학사 정보 연동 요청을 차단했습니다.";
  jest.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ status: 503, message }, { status: 503 }));

  await expect(fetchUserInfo("test-student", "test-password")).resolves.toEqual({
    success: false,
    message,
  });
});

it("accepts a successful import when a track is missing", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ status: 200, track1: "웹공학 트랙", track2: null }),
  );

  await expect(fetchUserInfo("test-student", "test-password")).resolves.toEqual({
    success: true,
    track: ["웹공학 트랙"],
  });
});
