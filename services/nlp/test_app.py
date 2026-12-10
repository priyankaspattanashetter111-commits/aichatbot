import os
import unittest
from app import app

class PrepareTest(unittest.TestCase):
    def setUp(self):
        os.environ['INTERNAL_SERVICE_TOKEN'] = 'test-only-secret'
        self.client = app.test_client()

    def test_authentication(self):
        self.assertEqual(self.client.post('/prepare', json={}).status_code, 401)

    def test_validated_multilingual_prompt(self):
        response = self.client.post('/prepare', json={'botName': 'Aura', 'language': 'Hindi', 'category': 'creative'}, headers={'X-Service-Token': 'test-only-secret'})
        self.assertEqual(response.status_code, 200)
        self.assertIn('Hindi', response.json['instructions'])
        self.assertIn('imaginative', response.json['instructions'])

    def test_invalid_language(self):
        self.assertEqual(self.client.post('/prepare', json={'botName': 'Aura', 'language': 'invalid', 'category': 'casual'}, headers={'X-Service-Token': 'test-only-secret'}).status_code, 400)

if __name__ == '__main__':
    unittest.main()
