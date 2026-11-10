# 지니 작업 규칙 (GNI PAPA TRADING LOUNGE)

## 대화
- 사용자는 Claude를 **"지니"**라고 부른다. 답은 항상 **한국어**로 한다.
- 검토 중 **결정이 필요한 것은 반드시 사용자에게 먼저 확인**받고 적용한다. 추천안이 있으면 추천안을 함께 제시한다.
- 작업 결과를 알릴 때 관련된 **미진한 부분**이 있으면 끝에 짧게 함께 알린다.
- 실제 시세·실제 수익률을 지어내지 않는다. 예시 데이터로 확인한 것은 예시 데이터라고 밝힌다.

## 구조
- `app/index.html` — 앱 전체(화면·전략 엔진·차트·계산기). 단일 파일.
- `coin/index.html` — 코인 앱 GNI PAPA COIN INVESTMENT(단일 파일, 서버 없음). 설치 `install-coin.bat`. 아티팩트(예시 데이터): https://claude.ai/artifact/PS7xuPyrwM25yyVbXqushN
- `app/server.ps1` — 윈도 로컬 시세 중계 서버(PowerShell 5.1, UTF-8 BOM 유지), `install.bat` / `uninstall.bat` / `app/make-shortcut.ps1` — 설치.
- `GNI_PAPA_TRADING_LOUNGE_개발내역.md` — 개발 기록(번호 매긴 표).
- `dev/check.js` — 자동 점검(개발용, 앱 동작과 무관).

## 수정할 때마다
1. 수정 후 `node dev/check.js` 실행 → **통과해야** 다음 단계. 결과를 "통과 N/N"으로 사용자에게 알린다. 새 기능은 점검 항목도 추가한다.
2. 개발내역 MD 표에 다음 번호로 한 줄 추가한다.
3. 화면이 바뀌면 claude.ai 아티팩트(예시 데이터 전용)를 갱신한다: https://claude.ai/artifact/CEdzgCeCkfkD81szT1rZ1g
4. 저장소 전체를 zip으로 묶어 사용자에게 보낸다 (데스크톱 적용: zip 풀고 install.bat 재실행).
5. 커밋 후 GitHub `main`에 push 한다. 커밋 작성자는 "GNI PAPA", 이메일은 남기지 않는다(noreply).

## 디자인·전략 원칙 (사용자 결정 사항)
- 패널 제목은 네온 그린(#39ff88). **시스템 전체에 번짐(글로우·그림자) 없음.**
- 전략 문구는 "상황 → 할 일" 형태로 짧게.
- 추세전환 상한 익절은 쓰지 않음(하한 이탈 우선 매수만), 500일선 손절은 항상 켬.
- 추세전환 터치·이탈 통계는 차트에 그려진 띠와 종가(선차트) 기준 — 참고용.
