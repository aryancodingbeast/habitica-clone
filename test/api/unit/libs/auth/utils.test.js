import {
  loginRes,
} from '../../../../../website/server/libs/auth/utils';
import {
  NotAuthorized,
} from '../../../../../website/common/script/libs/errors';

describe('Auth Utils', () => {
  let user; let res;
  beforeEach(() => {
    user = {
      auth: {
        blocked: false,
        local: {
          username: 'username_example',
        },
      },
    };
    res = {
      respond () {},
      t () {},
    };
    res.respond = sinon.spy();
  });
  describe('loginRes', () => {
    it('should throw error if user auth is blocked', () => {
      user.auth.blocked = true;

      expect(() => loginRes(user, res)).to.throw(NotAuthorized);
    });

    it('responds with credentials for an active user', () => {
      user._id = 'user-id';
      user.apiToken = 'user-token';

      loginRes(user, res);

      expect(res.respond).to.have.been.calledOnceWithExactly(200, {
        id: user._id,
        apiToken: user.apiToken,
        newUser: false,
        username: user.auth.local.username,
      });
    });
  });
});
