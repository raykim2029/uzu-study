# firestore.rules 내용을 Firebase 보안 규칙으로 게시해요 (Firebase Rules API를 바로 써요).
import os, sys
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

PROJECT = 'uzu-study'
cred = service_account.Credentials.from_service_account_file(
    os.environ['GOOGLE_APPLICATION_CREDENTIALS'], scopes=['https://www.googleapis.com/auth/cloud-platform'])
s = AuthorizedSession(cred)
base = f'https://firebaserules.googleapis.com/v1/projects/{PROJECT}'
src = open('firestore.rules', encoding='utf-8').read()

r = s.post(f'{base}/rulesets', json={'source': {'files': [{'name': 'firestore.rules', 'content': src}]}})
if r.status_code != 200:
    print('규칙 만들기 실패:', r.status_code, r.text[:800]); sys.exit(1)
ruleset = r.json()['name']
print('새 규칙 묶음:', ruleset)

rel = f'projects/{PROJECT}/releases/cloud.firestore'
r = s.patch(f'https://firebaserules.googleapis.com/v1/{rel}', json={'release': {'name': rel, 'rulesetName': ruleset}})
if r.status_code != 200:
    print('규칙 게시 실패:', r.status_code, r.text[:800]); sys.exit(1)
print('Firestore 규칙을 게시했어요.')
