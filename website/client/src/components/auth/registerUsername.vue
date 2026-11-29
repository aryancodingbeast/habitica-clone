<template>
  <div class="gradient-bg">
    <div
      id="privacy-tos"
      class="w-100"
    >
      <privacy-banner
        class="privacy-banner"
      />
      <div class="d-flex flex-column mx-auto pt-5 w-448px">
        <img
          class="mx-auto"
          src="@/assets/images/home/signup-quill@2x.png"
          width="120px"
        >
        <h1 class="mt-0 mb-3 white mx-auto">
          {{ $t('whatToCallYou') }}
        </h1>
        <form
          class="form mx-auto"
          @submit.prevent.stop="register()"
        >
          <input
            id="usernameInput"
            v-model="username"
            class="form-control dark"
            type="text"
            :placeholder="$t('username')"
            :class="{
              'mb-3': !usernameInvalid,
              'input-valid': username && usernameValid,
              'input-invalid mb-2': usernameInvalid,
            }"
          >
          <!-- eslint-disable vue/require-v-for-key -->
          <div
            v-for="issue in usernameIssues"
            class="input-error"
          >
            <!-- eslint-enable vue/require-v-for-key -->
            {{ issue }}
          </div>
          <p class="purple-600">
            {{ $t('usernameLimitations') }}
          </p>
          <div class="custom-control custom-checkbox mb-4">
            <input
              id="privacyTOS"
              v-model="privacyAccepted"
              class="custom-control-input dark"
              type="checkbox"
            >
            <label
              v-once
              class="custom-control-label purple-600"
              for="privacyTOS"
              v-html="$t('acceptPrivacyTOS', acceptLinks)"
            ></label>
          </div>
          <button
            class="btn btn-info d-flex justify-content-center
              align-items-center w-100 sign-up mx-auto mb-5"
            :disabled="!email || !username || usernameInvalid || !privacyAccepted"
            type="submit"
          >
            {{ $t('getStarted') }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style lang="scss">
  @import '@/assets/scss/colors.scss';

  #privacy-tos {
    position: relative;
    z-index: 2;
    width: 448px;
    background-image: url('@/assets/images/auth/seamless_stars_varied_opacity.png');
    background-repeat: repeat-x;

    a {
      color: $white;
      font-weight: bold;
      text-decoration: underline;
    }

    .privacy-banner a {
      color: $purple-300;
      font-weight: normal;
      text-decoration: none;

      &:hover {
        text-decoration: underline;
      }
    }
  }
</style>

<style lang="scss" scoped>
  @import '@/assets/scss/colors.scss';
  @import '@/assets/scss/privacy.scss';
  @import '@/assets/scss/forms.scss';

  p.purple-600 {
    line-height: 1.714;
  }

  .custom-checkbox {
    .custom-control-label::before {
      border-radius: 2px;
      margin-top: 2px;
    }

    .custom-control-input:checked~.custom-control-label::after {
      margin-top: 2px;
    }
  }

  .gradient-bg {
    background: linear-gradient(to bottom, $purple-200, $purple-300);
    height: 700px;
  }

  .input-error {
    font-size: 90%;
    width: 100%;
    margin-bottom: 1em;
  }

  .sign-up {
    border: 2px solid transparent;
    box-shadow: 0 1px 3px 0 rgba($black, 0.16), 0 1px 3px 0 rgba($black, 0.24);

    &:not(:disabled):not(.disabled) {
      &:focus, &:active {
        background-color: $blue-50;
        border: 2px solid $purple-400;
        box-shadow: 0 3px 6px 0 rgba($black, 0.16), 0 3px 6px 0 rgba($black, 0.24);
      }
    }
  }

  .w-448px {
    width: 448px;
  }
</style>

<script>
import debounce from 'lodash/debounce';
import PrivacyBanner from '@/components/header/banners/privacy';
import accountCreation from '@/mixins/accountCreation';
import sanitizeRedirect from '@/mixins/sanitizeRedirect';

export default {
  components: {
    PrivacyBanner,
  },
  mixins: [accountCreation, sanitizeRedirect],
  data () {
    return {
      privacyAccepted: false,
      usernameIssues: [],
      acceptLinks: {
        termsLink: '<a href="/static/terms" target="_blank" rel="noreferrer noopener">',
        privacyLink: '<a href="/static/privacy" target="_blank" rel="noreferrer noopener">',
        linkClose: '</a>',
      },
    };
  },
  computed: {
    usernameValid () {
      if (this.username?.length < 1) return false;
      return this.usernameIssues.length === 0;
    },
    usernameInvalid () {
      if (this.username?.length < 1) return false;
      return !this.usernameValid;
    },
  },
  watch: {
    username () {
      this.validateUsername(this.username || '');
    },
  },
  mounted () {
    const { email, password, passwordConfirm } = this.$store.state.registrationOptions;
    if (!email || !password || !passwordConfirm) {
      this.$router.push('/');
      return;
    }

    this.email = email;
    this.password = password;
    this.passwordConfirm = passwordConfirm;

    const usernameToCheck = email.split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '');
    if (usernameToCheck) {
      this.$store.dispatch('auth:verifyUsername', {
        username: usernameToCheck,
      }).then(res => {
        if (!res.issues && !this.username) {
          this.username = usernameToCheck;
        }
      });
    }
    document.getElementById('usernameInput').focus();
  },
  methods: {
    async register () {
      const { groupInvite, p, redirectTo } = this.$route.query;

      await this.$store.dispatch('auth:register', {
        username: this.username,
        email: this.email,
        password: this.password,
        passwordConfirm: this.passwordConfirm,
        groupInvite: groupInvite || p,
      });

      window.location.href = this.sanitizeRedirect(redirectTo);
    },
    // eslint-disable-next-line func-names
    validateUsername: debounce(function (username) {
      if (username.length < 1) {
        return;
      }
      this.$store.dispatch('auth:verifyUsername', {
        username: this.username,
      }).then(res => {
        if (res.issues !== undefined) {
          this.usernameIssues = res.issues;
        } else {
          this.usernameIssues = [];
        }
      });
    }, 500),
  },
};
</script>
