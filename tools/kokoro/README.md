# English Adventure — Kokoro
저장소 루트에서 실행합니다. Python 3.11 / espeak-ng / ffmpeg 필요.

```sh
python3.11 -m venv tools/kokoro/.venv
source tools/kokoro/.venv/bin/activate
python -m pip install -r tools/kokoro/requirements.txt
python tools/kokoro/generate.py --sample
open tools/kokoro/preview.html
python tools/kokoro/generate.py
```

이미 설치한 ~/kokoro-audio/.venv를 활성화해도 됩니다. 생성 모델은 최초 실행 시 다운로드됩니다. MP3와 index.js는 assets/audio/에 생성됩니다. 생성된 파일은 git add로 커밋하세요. 가상환경은 제외됩니다. 기존 파일은 건너뜁니다. --force는 재생성합니다.

목록은 기존 Word Games 데이터와 Play & Learn 소스에서 추출하고 일부 동적 문장을 확장한 후보 목록입니다. 일부 화면용 문자열도 포함할 수 있으며 모든 동적 표현의 완전성은 보장하지 않습니다. 한국어는 기존 TTS 유지, 효과음은 기존 합성 유지. 개별 음소/블렌딩 전용 파일은 검증 필요로 제외했습니다. 게임에서 누락된 영어 문장을 자동 기록합니다. 배포한 사이트의 tools/kokoro/preview.html에서 누락 표현 JSON 저장을 눌러 같은 브라우저의 기록을 다운로드하고 다음을 실행하세요.

```sh
python tools/kokoro/generate.py --missing ~/Downloads/missing.json
```

기존 게임 학습 데이터와 ID 설정은 수정하지 않습니다. 생성 결과는 직접 청취하세요.
