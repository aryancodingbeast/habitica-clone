import axios from 'axios';

export async function savePlan (store, path, body = {}) {
  const response = await axios.post(`/api/v4/focus${path}`, body);
  store.state.focusRevision += 1;
  await store.dispatch('user:fetch', { forceLoad: true });
  await store.dispatch('tasks:fetchUserTasks', { forceLoad: true });
  return response.data.data.focus;
}
