import { Injectable } from '@nestjs/common';
import * as admin from 'firebase-admin';
import type { DecodedIdToken } from 'firebase-admin/auth';

@Injectable()
export class FirebaseAdminService {
  constructor() {
    const json = process.env['FIREBASE_SERVICE_ACCOUNT_JSON'];
    if (!json) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not set');
    }

    let serviceAccount: admin.ServiceAccount;
    try {
      serviceAccount = JSON.parse(json) as admin.ServiceAccount;
    } catch {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON');
    }

    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    }
  }

  async verifyIdToken(token: string): Promise<DecodedIdToken> {
    return admin.auth().verifyIdToken(token);
  }
}
