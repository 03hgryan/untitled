<script lang="ts">
  import { onMount } from "svelte";

  let text = "";
  let textDJ = "";

  async function handleSubmit() {
    if (text.trim() === "") {
      alert("Please enter some text.");
      return;
    }
    try {
      const response = await fetch("http://localhost:3000/api/post", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text }),
      });

      if (response.ok) {
        const data = await response.json();
        text = "";
        console.log(data);
        alert("Data sent successfully!");
      } else {
        alert("Failed to send data.");
      }
    } catch (error) {
      console.error("Error:", error);
      alert("An error occurred.");
    }

    fetchData();
  }

  let users: Array<{ id: number; name: string }> = [];
  let djUsers: Array<{ id: number; name: string }> = [];

  async function fetchData() {
    try {
      const response = await fetch("http://localhost:3000/api/get");
      if (response.ok) {
        const data = await response.json();
        console.log(data);
        users = data;
        alert("Data fetched successfully!");
      } else {
        console.error("Failed to fetch data.");
        alert("Failed to fetch data.");
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      alert("Error fetching data.");
    }
  }
  // delete user
  async function deleteUser(id: number) {
    try {
      const response = await fetch(`http://localhost:3000/api/delete/${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        users = users.filter((user) => user.id !== id);
        console.log("User deleted successfully");
        alert("User deleted successfully");
      } else {
        console.error("Failed to delete user.");
        alert("Failed to delete user.");
      }
    } catch (error) {
      console.error("Error deleting user:", error);
      alert("Error deleting user.");
    }
    fetchData();
  }

  // edit user
  async function editUser(id: number, newName: string) {
    try {
      const response = await fetch(`http://localhost:3000/api/edit/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: newName }),
      });

      if (response.ok) {
        const data = await response.json();
        users = users.map((user) => (user.id === id ? { ...user, name: data.name } : user));
        console.log("User edited successfully");
        alert("User edited successfully");
      } else {
        console.error("Failed to edit user.");
        alert("Failed to edit user.");
      }
    } catch (error) {
      console.error("Error editing user:", error);
      alert("Error editing user.");
    }

    fetchData();
  }

  // ai api
  async function fetchDJData() {
    try {
      const response = await fetch("http://localhost:8000/api/users/");
      if (response.ok) {
        const data = await response.json();
        console.log("DJ working?", data);
        djUsers = data;
        alert("Data fetched successfully from DJ!");
      } else {
        console.error("Failed to fetch data.");
        alert("Failed to fetch data from DJ.");
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      alert("Error fetching data from DJ.");
    }
  }

  async function handleDJSubmit() {
    if (textDJ.trim() === "") {
      alert("Please enter some text.");
      return;
    }
    try {
      const response = await fetch("http://localhost:8000/api/users/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: textDJ }),
      });

      if (response.ok) {
        const data = await response.json();
        textDJ = "";
        console.log(data);
        alert("Data sent successfully to DJ!");
      } else {
        alert("Failed to send data to DJ.");
      }
    } catch (error) {
      console.error("Error:", error);
      alert("An error occurred.");
    }

    fetchDJData();
  }

  // edit DJ user
  async function editDJUser(id: number, newName: string) {
    try {
      const response = await fetch(`http://localhost:8000/api/users/${id}/`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: newName }),
      });

      if (response.ok) {
        const data = await response.json();
        users = users.map((user) => (user.id === id ? { ...user, name: data.name } : user));
        console.log("DJ User edited successfully");
        alert("DJ User edited successfully");
      } else {
        console.error("Failed to edit DJ User.");
        alert("Failed to edit DJ User.");
      }
    } catch (error) {
      console.error("Error editing DJ User:", error);
      alert("Error editing DJ User.");
    }

    fetchDJData();
  }
  // delete DJ user
  async function deleteDJUser(id: number) {
    try {
      const response = await fetch(`http://localhost:8000/api/users/${id}/`, {
        method: "DELETE",
      });

      if (response.ok) {
        users = users.filter((user) => user.id !== id);
        console.log("DJ User deleted successfully");
        alert("DJ User deleted successfully");
      } else {
        console.error("Failed to delete DJ User.");
        alert("Failed to delete DJ User.");
      }
    } catch (error) {
      console.error("Error deleting DJ User:", error);
      alert("Error deleting DJ User.");
    }

    fetchDJData();
  }

  onMount(() => {
    fetchData();
    fetchDJData();
  });
</script>

<svelte:head>
  <title>Home</title>
  <meta name="description" content="Svelte demo app" />
</svelte:head>

<section>
  <h1>Send data to server</h1>
  <form on:submit|preventDefault={handleSubmit}>
    <input type="text" bind:value={text} placeholder="Enter text" />
    <button type="submit">Send</button>
  </form>
  <h1>Send data to DJ server</h1>
  <form on:submit|preventDefault={handleDJSubmit}>
    <input type="text" bind:value={textDJ} placeholder="Enter text" />
    <button type="submit">Send</button>
  </form>
  <h2>Users</h2>
  <ul>
    {#each users as user}
      <div
        style="display: flex; gap: 50px; align-items: center; margin-bottom: 1rem; border: 1px solid #ccc; padding: 1rem;"
      >
        <div style="font-weight: bold;">
          name: {user.name}
        </div>
        <div style="display: flex; gap: 1rem;">
          <div>
            <h2>Handlers</h2>
            <button on:click={() => editUser(user.id, prompt("New name:", user.name) || user.name)}>Edit</button>
            <button on:click={() => deleteUser(user.id)}>Delete</button>
          </div>
        </div>
      </div>
    {/each}
  </ul>
  <h2>DJ Users</h2>
  <ul>
    {#each djUsers as user}
      <div
        style="display: flex; gap: 50px; align-items: center; margin-bottom: 1rem; border: 1px solid #ccc; padding: 1rem;"
      >
        <div style="font-weight: bold;">
          name: {user.name}
        </div>
        <div style="display: flex; gap: 1rem;">
          <div>
            <h2>DJ Handlers</h2>
            <button on:click={() => editDJUser(user.id, prompt("New name:", user.name) || user.name)}>Edit</button>
            <button on:click={() => deleteDJUser(user.id)}>Delete</button>
          </div>
        </div>
      </div>
    {/each}
  </ul>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    flex: 0.6;
  }
</style>
