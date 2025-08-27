<script lang="ts">
  import { onMount } from "svelte";

  let text = "";

  async function handleSubmit() {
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

  async function fetchData() {
    try {
      const response = await fetch("http://localhost:3000/api/get");
      if (response.ok) {
        const data = await response.json();
        console.log(data);
        users = data;
      } else {
        console.error("Failed to fetch data.");
      }
    } catch (error) {
      console.error("Error fetching data:", error);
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
      } else {
        console.error("Failed to delete user.");
      }
    } catch (error) {
      console.error("Error deleting user:", error);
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
      } else {
        console.error("Failed to edit user.");
      }
    } catch (error) {
      console.error("Error editing user:", error);
    }

    fetchData();
  }

  onMount(() => {
    fetchData();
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
  <ul>
    {#each users as user}
      <li>
        {user.name}
        <button on:click={() => editUser(user.id, prompt("New name:", user.name) || user.name)}>Edit</button>
        <button on:click={() => deleteUser(user.id)}>Delete</button>
      </li>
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
