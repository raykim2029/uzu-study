# Realtime Database(다 같이 하기) 보안 규칙을 게시하고, 승인된 사람과 관리자 명단을 맞춰요.
# 명단은 Firestore users 문서(approved, role)를 보고 만들어요.
import os, sys, json
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

PROJECT = 'uzu-study'
DB = 'https://uzu-study-default-rtdb.asia-southeast1.firebasedatabase.app'
cred = service_account.Credentials.from_service_account_file(os.environ['GOOGLE_APPLICATION_CREDENTIALS'], scopes=[
    'https://www.googleapis.com/auth/cloud-platform', 'https://www.googleapis.com/auth/firebase.database', 'https://www.googleapis.com/auth/userinfo.email'])
s = AuthorizedSession(cred)

rules = open('database.rules.json', encoding='utf-8').read()
r = s.put(f'{DB}/.settings/rules.json', data=rules.encode('utf-8'))
if r.status_code != 200:
    print('규칙 게시 실패:', r.status_code, r.text[:800]); sys.exit(1)
print('Realtime Database 규칙을 게시했어요.')

ok, admin, page = {}, {}, ''
while True:
    u = f'https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/users?pageSize=300' + (f'&pageToken={page}' if page else '')
    r = s.get(u)
    if r.status_code != 200:
        print('사용자 목록 읽기 실패:', r.status_code, r.text[:500]); sys.exit(1)
    j = r.json()
    for d in j.get('documents', []):
        uid = d['name'].split('/')[-1]; f = d.get('fields', {})
        if f.get('approved', {}).get('booleanValue'): ok[uid] = True
        if f.get('role', {}).get('stringValue') == 'admin': admin[uid] = True; ok[uid] = True
    page = j.get('nextPageToken', '')
    if not page: break
r = s.patch(f'{DB}/mp.json', data=json.dumps({'ok': ok or None, 'admin': admin or None}))
if r.status_code != 200:
    print('명단 맞추기 실패:', r.status_code, r.text[:500]); sys.exit(1)
print(f'명단을 맞췄어요: 승인 {len(ok)}명, 관리자 {len(admin)}명')
