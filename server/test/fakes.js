// Stand-ins for Stripe and the AI model so tests never touch the network.
function fakeStripe() {
  const intents = new Map();
  const refunds = [];
  let n = 0;
  return {
    intents,
    refunds: {
      list: refunds,
      create: async (args) => void refunds.push(args),
    },
    paymentIntents: {
      create: async (args) => {
        const id = `pi_test_${++n}`;
        const intent = { id, client_secret: `${id}_secret_x`, status: "requires_payment_method", ...args };
        intents.set(id, intent);
        return intent;
      },
      retrieve: async (id) => intents.get(id),
    },
    pay: (id) => (intents.get(id).status = "succeeded"),
  };
}

function fakeAi(reply) {
  return {
    chat: {
      completions: {
        create: async (request) => ({
          choices: [{ message: { content: typeof reply === "function" ? reply(request) : reply } }],
        }),
      },
    },
  };
}

module.exports = { fakeStripe, fakeAi };
