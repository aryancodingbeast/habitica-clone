import { requester } from '../../../../../helpers/api-integration/v3';

describe('Disabled social authentication', () => {
  it('rejects Google sign-in', async () => {
    await expect(requester().post('/user/auth/social', { network: 'google' }))
      .to.eventually.be.rejected.and.have.property('code', 404);
  });

  it('rejects both Apple callbacks', async () => {
    const api = requester();

    await expect(api.get('/user/auth/apple'))
      .to.eventually.be.rejected.and.have.property('code', 404);
    await expect(api.post('/user/auth/apple', {}))
      .to.eventually.be.rejected.and.have.property('code', 404);
  });
});
