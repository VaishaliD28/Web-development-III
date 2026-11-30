// Client script to demonstrate Real-Time Chat (Socket.IO) exactly as shown in Figure 3
const http = require('http');

// Helper to send chat events over native WebSocket in Node 22+
async function runClientChatDemo() {
  console.log('Connecting 2 chat clients to http://localhost:5000...\n');

  if (typeof WebSocket === 'undefined') {
    console.error('Native WebSocket requires Node.js v21+');
    return;
  }

  // Helper to open socket and listen
  function createClient(username, defaultRoom = 'general') {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket('ws://localhost:5000');

      ws.onopen = () => {
        // Send join event
        ws.send(JSON.stringify({ event: 'join', data: defaultRoom }));
        resolve(ws);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.event === 'chat message') {
            const data = msg.data[0];
            console.log(`[Client Received] [${data.room}] ${data.username}: ${data.message}`);
          }
        } catch (e) {}
      };

      ws.onerror = (err) => reject(err);
    });
  }

  try {
    // Client 1: Aditi
    const client1 = await createClient('Aditi');
    await new Promise((r) => setTimeout(r, 400));

    // Client 2: Rohan
    const client2 = await createClient('Rohan');
    await new Promise((r) => setTimeout(r, 400));

    // Message 1 from Aditi
    client1.send(
      JSON.stringify({
        event: 'chat message',
        data: {
          room: 'general',
          username: 'Aditi',
          message: 'Hey team, backend is ready 🚀'
        }
      })
    );
    await new Promise((r) => setTimeout(r, 600));

    // Message 2 from Rohan
    client2.send(
      JSON.stringify({
        event: 'chat message',
        data: {
          room: 'general',
          username: 'Rohan',
          message: 'Testing chat now...'
        }
      })
    );
    await new Promise((r) => setTimeout(r, 600));

    // Message 3 from Aditi
    client1.send(
      JSON.stringify({
        event: 'chat message',
        data: {
          room: 'general',
          username: 'Aditi',
          message: 'Messages arriving in real time ⚡'
        }
      })
    );
    await new Promise((r) => setTimeout(r, 800));

    client1.close();
    client2.close();
    console.log('\nDemo complete. Check your server terminal to see the logs matching Fig 3!');
  } catch (err) {
    console.error('Error connecting to server. Make sure "node server.js" is running on port 5000:', err.message);
  }
}

runClientChatDemo();
