// Điều khoản Platform API (game chạy ngoài hub) – BẢN THỬ NGHIỆM (beta), lấy từ bản nháp "Điều khoản dịch vụ & Chính sách
// dữ liệu – Monlabs Platform API". Các điểm còn chờ quyết định (pháp nhân, luật áp dụng, mức trần bồi thường, thời hạn
// báo trước…) chưa đưa vào; khi luật sư chốt → sửa nội dung + ĐỔI PLATFORM_TERMS_VERSION trong
// src/modules/developer/terms.ts để mọi studio đồng ý lại.

type Terms = { title: string; intro: string; sections: { heading: string; items: string[] }[] };

export const PLATFORM_TERMS: Record<"vi" | "en", Terms> = {
  vi: {
    title: "Điều khoản Platform API",
    intro:
      "Điều khoản này áp dụng khi studio của bạn dùng Platform API của Monlabs cho game chạy ngoài Game Hub (đăng nhập người chơi, lưu điểm, bảng xếp hạng, Server API, webhook). Đây là bản dùng trong giai đoạn thử nghiệm (beta) và sẽ được hoàn thiện; khi có phiên bản mới, chủ studio cần đồng ý lại trước khi tạo key mới. Điều khoản người đăng game lên hub vẫn áp dụng riêng.",
    sections: [
      {
        heading: "1. Định nghĩa",
        items: [
          "Dịch vụ: Client API (/api/p1), Server API (/api/s1), SDK, webhook, trang Developer và tài liệu tại docs.monlabs.fun.",
          "Khách hàng: studio (một hoặc nhiều thành viên đăng nhập bằng ví) dùng Dịch vụ cho game của mình.",
          "Project: một game của studio có ít nhất một key chưa thu hồi.",
          "Người chơi: người chơi game của Khách hàng, đăng nhập bằng ví hoặc chơi khách.",
        ],
      },
      {
        heading: "2. Tài khoản và key",
        items: [
          "Khách hàng chịu trách nhiệm về mọi thao tác thực hiện bằng ví của thành viên studio và bằng key của studio.",
          "Publishable key (pk_live_…) được phép nằm trong mã game nhưng chỉ hoạt động trên domain đã khai báo. Secret key (sk_live_…) và khóa ký webhook (whsec_…) phải giữ bí mật, chỉ dùng trên máy chủ.",
          "Monlabs chỉ lưu bản băm của key và không xem lại được key. Nếu key bị lộ, Khách hàng thu hồi ngay trên trang Developer.",
        ],
      },
      {
        heading: "3. Gói, hạn mức và giá",
        items: [
          "Gói Free, Pro, Business với hạn mức công bố tại monlabs.fun. Hạn mức tính theo tháng dương lịch (UTC) và chỉ tính game chạy ngoài hub.",
          "Vượt hạn mức: người chơi vẫn chơi được nhưng điểm mới không được lưu; không tự tính phí vượt mức. Trang Developer cảnh báo khi đạt 80% và 100%.",
          "Gói hết hạn thì tự về Free: Server API và webhook ngừng hoạt động, dữ liệu không bị xóa.",
          "Trong giai đoạn beta chưa thu tiền. Monlabs sẽ báo trước trên trang Developer trước khi bắt đầu thu tiền hoặc tăng giá; Khách hàng có thể ngừng dùng mà không mất phí.",
        ],
      },
      {
        heading: "4. Việc bị cấm",
        items: [
          "Dùng Dịch vụ cho cờ bạc, cơ chế đổi điểm ra tiền hoặc tài sản có giá trị, hoặc nội dung vi phạm pháp luật Việt Nam.",
          "Tạo điểm giả, tạo hàng loạt người chơi khách, hoặc né luật chống gian lận và giới hạn tần suất.",
          "Thu thập địa chỉ ví hay dữ liệu người chơi qua Dịch vụ để bán, quảng cáo ngoài game, hoặc gửi giao dịch tiền mã hóa người chơi không yêu cầu.",
          "Dùng địa chỉ webhook để khiến máy chủ Monlabs tấn công hoặc dò quét hệ thống khác.",
          "Bán lại hoặc cho thuê lại Dịch vụ khi không có thỏa thuận riêng.",
        ],
      },
      {
        heading: "5. Nội dung và dữ liệu",
        items: [
          "Khách hàng giữ toàn bộ quyền với game, tên và hình ảnh của mình; Monlabs chỉ lưu và xử lý để cung cấp Dịch vụ, và chỉ nêu tên game của Khách hàng khi được đồng ý.",
          "Khách hàng chịu trách nhiệm về nội dung game và có chính sách quyền riêng tư cho game, nói rõ game dùng Monlabs để đăng nhập và lưu điểm.",
          "Monlabs không thu email, số điện thoại hay mật khẩu của người chơi qua Platform API; người chơi được nhận ra bằng địa chỉ ví công khai hoặc tài khoản khách.",
          "Dữ liệu xuất qua Server API (điểm, mã người chơi, địa chỉ ví) hay nhận qua webhook thuộc trách nhiệm bảo vệ của Khách hàng kể từ lúc rời khỏi Monlabs.",
          "Người chơi gửi yêu cầu xóa dữ liệu cho Khách hàng; Khách hàng xóa điểm qua Server API hoặc chuyển yêu cầu xóa tài khoản về admin@monlabs.fun. Người chơi cũng tự xóa được tài khoản trên trang hồ sơ của Game Hub.",
          "Thời gian giữ dữ liệu và các nhà cung cấp hạ tầng được nêu trong Chính sách quyền riêng tư tại play.monlabs.fun/privacy.",
        ],
      },
      {
        heading: "6. Tạm ngừng và chấm dứt",
        items: [
          "Monlabs được tạm ngừng key, khóa game hoặc studio khi có vi phạm mục 4, dấu hiệu key bị lộ, hoặc lưu lượng gây hại cho hệ thống, và báo cho Khách hàng trên trang Developer.",
          "Khách hàng ngừng dùng bất cứ lúc nào bằng cách thu hồi mọi key, và có thể yêu cầu xuất hoặc xóa dữ liệu game qua admin@monlabs.fun.",
        ],
      },
      {
        heading: "7. Vận hành",
        items: [
          "Dịch vụ được cung cấp \"nguyên trạng\" trong giai đoạn beta, chưa có cam kết thời gian hoạt động (SLA). Trạng thái hệ thống công bố tại monlabs.fun/status.",
          "Monlabs báo trước trên trang Developer và tài liệu trước khi bỏ một API đã công bố.",
          "Liên hệ: admin@monlabs.fun.",
        ],
      },
    ],
  },
  en: {
    title: "Platform API Terms",
    intro:
      "These terms apply when your studio uses the Monlabs Platform API for games running outside Game Hub (player sign-in, scores, leaderboards, Server API, webhooks). This is the beta version and will be finalised; when a new version is published, the studio owner must accept it again before creating new keys. The terms for publishing games on the hub still apply separately.",
    sections: [
      {
        heading: "1. Definitions",
        items: [
          "Service: the Client API (/api/p1), Server API (/api/s1), SDK, webhooks, the Developer page and the documentation at docs.monlabs.fun.",
          "Customer: a studio (one or more members signed in with a wallet) using the Service for its games.",
          "Project: a studio game with at least one unrevoked key.",
          "Player: a player of the Customer's game, signed in with a wallet or playing as a guest.",
        ],
      },
      {
        heading: "2. Accounts and keys",
        items: [
          "The Customer is responsible for every action taken with its members' wallets and with its keys.",
          "Publishable keys (pk_live_…) may appear in game code but only work on declared domains. Secret keys (sk_live_…) and webhook signing secrets (whsec_…) must be kept secret and used only on servers.",
          "Monlabs stores only a hash of each key and cannot show it again. If a key leaks, the Customer revokes it immediately on the Developer page.",
        ],
      },
      {
        heading: "3. Plans, limits and pricing",
        items: [
          "Free, Pro and Business plans with the limits published on monlabs.fun. Limits are per calendar month (UTC) and only count games running outside the hub.",
          "Over the limit: players can keep playing but new scores are not saved; there are no automatic overage charges. The Developer page warns at 80% and 100%.",
          "When a plan expires it falls back to Free: the Server API and webhooks stop, and no data is deleted.",
          "There are no charges during the beta. Monlabs will give notice on the Developer page before charging or raising prices; the Customer can stop using the Service at no cost.",
        ],
      },
      {
        heading: "4. Prohibited use",
        items: [
          "Gambling, mechanics that convert scores into money or anything of value, or content that breaks Vietnamese law.",
          "Faking scores, mass-creating guest players, or evading anti-cheat rules and rate limits.",
          "Collecting wallet addresses or player data through the Service to sell, advertise outside the game, or send crypto transactions players didn't ask for.",
          "Using webhook URLs to make Monlabs servers attack or scan other systems.",
          "Reselling or sub-licensing the Service without a separate agreement.",
        ],
      },
      {
        heading: "5. Content and data",
        items: [
          "The Customer keeps all rights to its games, names and images; Monlabs only stores and processes them to provide the Service, and only names the Customer's game publicly with consent.",
          "The Customer is responsible for its game content and must have a privacy policy for the game stating that it uses Monlabs for sign-in and scores.",
          "Monlabs doesn't collect players' emails, phone numbers or passwords through the Platform API; players are identified by their public wallet address or a guest account.",
          "Data exported through the Server API (scores, player ids, wallet addresses) or received by webhook is the Customer's responsibility to protect once it leaves Monlabs.",
          "Players send deletion requests to the Customer; the Customer deletes scores through the Server API or forwards account-deletion requests to admin@monlabs.fun. Players can also delete their account from their Game Hub profile.",
          "Data retention and infrastructure providers are described in the privacy policy at play.monlabs.fun/privacy.",
        ],
      },
      {
        heading: "6. Suspension and termination",
        items: [
          "Monlabs may suspend keys, games or studios for breaches of section 4, signs of leaked keys, or traffic that harms the system, and will notify the Customer on the Developer page.",
          "The Customer may stop at any time by revoking all keys, and may request export or deletion of game data via admin@monlabs.fun.",
        ],
      },
      {
        heading: "7. Operations",
        items: [
          "During the beta the Service is provided \"as is\" with no uptime commitment (SLA). System status is published at monlabs.fun/status.",
          "Monlabs gives notice on the Developer page and in the docs before removing a published API.",
          "Contact: admin@monlabs.fun.",
        ],
      },
    ],
  },
};
