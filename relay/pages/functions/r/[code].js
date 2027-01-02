// 들어온 그대로 중계 방에 건네요. 누가 들어올 수 있는지는 중계 방이 확인해요
export const onRequest = c => c.env.RELAY.fetch(c.request);
