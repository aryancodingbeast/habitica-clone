<template>
  <div class="row">
    <secondary-menu class="col-12">
      <template
        v-for="routePath in tabs"
      >
        <router-link
          v-if="allowedToShowTab(routePath)"
          :key="routePath"

          class="nav-link"
          :to="{name: routePath}"
          exact="exact"
          :class="{'active': $route.name === routePath}"
        >
          {{ $t(pathTranslateKey(routePath)) }}
        </router-link>
      </template>
    </secondary-menu>
    <div
      class="col-12 d-flex"
      :class="{'justify-content-center': applyNarrowView}"
    >
      <div
        :class="{
          'settings-content': applyNarrowView,
          'full-width-content': !applyNarrowView,
        }"
      >
        <router-view />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
  @import '@/assets/scss/colors.scss';

  .full-width-content {
    width: 100%;
    margin-left: 10%;
    margin-right: 10%;
  }

  .settings-content {
    flex: 0 0 751px;
    max-width: unset;

    ::v-deep {
      table td {
        padding: 0.5rem;
      }

      table tr.expanded td {
        padding-bottom: 1.5rem;
      }

      .settings-label {
        font-weight: bold;
        color: $gray-50;

        width: 23%;
      }

      small {
        line-height: 1.33;
      }

      .settings-label, .settings-value, a, p {
        line-height: 1.71;
      }

      .input-area .settings-label {
        width: unset;
      }

      .settings-value {
        color: $gray-50;

        width: auto;
      }

      .settings-button {
        width: 30%;
        text-align: end;
      }

      .dialog-title {
        font-size: 14px;
        font-weight: bold;
        color: $purple-300;

        &.danger {
          color: $maroon-50;
        }
      }

      .dialog-disclaimer {
        color: $gray-50;
      }

      .input-area {
        width: 320px;
        margin: 1rem auto 0;
      }

      .edit-link {
        &:hover {
          text-decoration: underline;
        }
      }

      .remove-link {
        color: $maroon-50 !important;

        &:hover {
          text-decoration: underline;
        }
      }
    }
  }
</style>

<script>
import SecondaryMenu from '@/components/secondaryMenu';
import { userStateMixin } from '@/mixins/userState';

export default {
  components: {
    SecondaryMenu,
  },
  mixins: [userStateMixin],
  data () {
    return {
      tabs: [
        'general',
        'siteData',
        'promoCode',
        'transactions',
        'notifications',
      ],
    };
  },
  computed: {
    applyNarrowView () {
      return this.$route.name !== 'transactions';
    },
  },
  methods: {
    /**
     * @param {String} tabName
     * @returns {Boolean}
     */
    allowedToShowTab (tabName) {
      const transactionsTab = tabName === 'transactions';

      return transactionsTab
        ? this.hasPermission(this.user, 'userSupport')
        : true;
    },

    pathTranslateKey (path) {
      if (path === 'api') {
        return 'API';
      }
      return path;
    },
  },
};
</script>
