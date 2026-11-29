<template>
  <div class="task-suggestions mt-3 mb-3">
    <div class="suggestions-heading">
      <h3 class="h5 mb-0">Task suggestions</h3>
      <button
        type="button"
        class="btn btn-secondary"
        :disabled="loading || adding"
        @click="load"
      >
        {{ loading ? 'Finding suggestions…' : loaded ? 'Refresh suggestions' : 'Suggest next tasks' }}
      </button>
    </div>
    <ul v-if="suggestions.length" class="list-unstyled mb-0">
      <li v-for="suggestion in suggestions" :key="suggestion.title" class="suggestions-heading suggestion">
        <div>
          <strong>{{ suggestion.title }}</strong>
          <small class="d-block">{{ reasons[suggestion.reason] }} · {{ suggestion.source }}</small>
        </div>
        <button
          type="button"
          class="btn btn-outline-primary"
          :aria-label="`Add ${suggestion.title} as a To Do`"
          :disabled="loading || adding"
          @click="add(suggestion)"
        >
          Add To Do
        </button>
      </li>
    </ul>
    <p v-else-if="loaded && !loading" class="mb-0 mt-2">
      {{ status ? 'Refresh for more suggestions.' : 'Add or complete a personal task to get suggestions.' }}
    </p>
    <p v-if="status" class="mb-0 mt-2" role="status">{{ status }}</p>
    <p v-if="error" class="text-danger mb-0 mt-2" role="alert">{{ error }}</p>
  </div>
</template>

<script>
import axios from 'axios';

export default {
  data () {
    return {
      suggestions: [],
      loading: false,
      loaded: false,
      adding: false,
      status: '',
      error: '',
      reasons: { completed: 'Follow-up', checklist: 'Checklist step', active: 'Smaller first step' },
    };
  },
  methods: {
    async load () {
      if (this.loading || this.adding) return;
      this.loading = true;
      this.status = '';
      this.error = '';
      try {
        const response = await axios.get('/api/v4/focus/suggestions');
        this.suggestions = response.data.data;
        this.loaded = true;
      } catch {
        this.error = 'Could not load suggestions. Try again.';
      } finally {
        this.loading = false;
      }
    },
    async add (suggestion) {
      if (this.adding || this.loading) return;
      this.adding = true;
      this.status = '';
      this.error = '';
      try {
        await axios.post('/api/v4/tasks/user', { type: 'todo', text: suggestion.title });
        this.suggestions = this.suggestions.filter(item => item !== suggestion);
        this.status = 'Added to your To Dos.';
      } catch {
        this.error = 'Could not add that task. Try again.';
      } finally {
        this.adding = false;
      }
      if (this.status) {
        try {
          await this.$store.dispatch('tasks:fetchUserTasks', { forceLoad: true });
        } catch {
          this.status = 'Task saved. Refresh the board to see it.';
        }
      }
    },
  },
};
</script>

<style scoped lang="scss">
@import '@/assets/scss/colors.scss';

.task-suggestions {
  padding: .75rem;
  border: 1px solid $gray-500;
  border-radius: 6px;
}

.suggestions-heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: .5rem;
}

.suggestion {
  border-top: 1px solid $gray-500;
  margin-top: .6rem;
  padding-top: .6rem;
  overflow-wrap: anywhere;
}
</style>
