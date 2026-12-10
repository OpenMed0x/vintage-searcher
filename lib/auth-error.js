const messages = {
  invalid_grant: "邮箱或密码不正确，请重试。",
  invalid_username_or_password: "邮箱或密码不正确，请重试。",
  unauthenticated: "登录状态已失效，请重新登录。",
  network: "网络连接失败，请稍后重试。",
  "backend-unavailable": "服务暂时不可用，请稍后重试。",
  rate_limited: "操作过于频繁，请稍后再试。",
  invalid_verification: "验证码不正确或已过期，请重新获取。",
};

export function authMessage(error, fallback = "操作失败，请重试。") {
  if (!error) return "";
  if (messages[error.kind]) return messages[error.kind];
  if (messages[error.code]) return messages[error.code];
  return error.message || fallback;
}
