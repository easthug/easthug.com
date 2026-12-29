# easthug.com

이스트허그 홈페이지. GitHub Pages가 `main`을 그대로 보여준다.

- `base/` 디자인 바탕 화면. 디자인을 바꿀 때만 고친다.
- `a/` 디자인에 쓰는 사진과 글꼴, `support.js` 화면을 그리는 스크립트
- `admin/` 관리 화면 (easthug.com/admin). 사진, 문구, 작품을 고치고 대표가 공개한다.
- `index.html`과 나머지 페이지, `content/img/` 관리 화면의 "홈페이지에 공개"가 만드는 결과물. 직접 고치면 다음 공개 때 덮어쓴다.
- `supabase/` 저장 공간 설정

`base/`를 고친 뒤에는 관리 화면에서 한 번 공개해야 홈페이지에 반영된다.

## 처음 한 번 연결하기

1. Supabase에서 새 프로젝트를 만든다. 지역은 Seoul.
2. Authentication > Sign In / Providers에서 "Allow new users to sign up"을 끈다.
3. SQL Editor에 `supabase/schema.sql`을 붙여 넣고 실행한다.
4. Authentication > Users > Add user로 east@easthug.com 계정을 만든다. "Auto Confirm User"를 켠다.
5. SQL Editor에 `supabase/owner.sql`을 붙여 넣고 실행한다. 표에 owner가 보이면 된다.
6. GitHub > Settings > Developer settings > Fine-grained tokens에서 토큰을 만든다. 저장소는 easthug/easthug.com 하나만, 권한은 Contents: Read and write만.
7. Supabase > Edge Functions > Secrets에 `GITHUB_TOKEN` 이름으로 그 토큰을 넣는다. 토큰은 저장소나 채팅에 적지 않는다.
8. Edge Functions > Deploy a new function > Via Editor에서 이름을 `site`로 하고 `supabase/functions/site/index.ts`를 붙여 넣어 배포한다. 설정에서 "Verify JWT"는 끈다. 로그인 확인은 함수가 직접 한다.
9. Project Settings > API Keys의 publishable 키와 프로젝트 주소를 `admin/config.js`에 넣는다. secret 키는 넣지 않는다.

토큰이 만료되면 공개 단추가 알려준다. 6, 7번을 다시 하면 된다.
