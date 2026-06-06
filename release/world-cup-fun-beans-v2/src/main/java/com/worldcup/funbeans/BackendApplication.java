package com.worldcup.funbeans;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.math.RoundingMode;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.annotation.PostConstruct;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@SpringBootApplication
public class BackendApplication {
  public static void main(String[] args) {
    SpringApplication.run(BackendApplication.class, args);
  }

  @Bean
  WebMvcConfigurer corsConfigurer() {
    return new WebMvcConfigurer() {
      @Override
      public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
            .allowedOriginPatterns("*")
            .allowedMethods("*")
            .allowedHeaders("*")
            .allowCredentials(false)
            .maxAge(3600);
      }
    };
  }
}

@RestController
@RequestMapping("/api")
class ApiController {
  private final AppService service;

  ApiController(AppService service) {
    this.service = service;
  }

  @GetMapping("/state")
  AppState state() {
    return service.state();
  }

  @PostMapping("/auth/register")
  AuthResponse register(@RequestBody RegisterRequest request) {
    return service.register(request);
  }

  @PostMapping("/auth/login")
  AuthResponse login(@RequestBody LoginRequest request) {
    return service.login(request);
  }

  @PostMapping("/guesses")
  Map<String, Object> guess(@RequestHeader("Authorization") String authorization, @RequestBody GuessRequest request) {
    service.createGuess(userToken(authorization), request);
    return Map.of("state", service.state());
  }

  @PostMapping("/circles")
  Map<String, Object> createCircle(@RequestHeader("Authorization") String authorization, @RequestBody CircleRequest request) {
    service.createCircle(userToken(authorization), request);
    return Map.of("state", service.state());
  }

  @GetMapping("/circles/search")
  List<CircleSearchView> searchCircles(@RequestHeader("Authorization") String authorization, @RequestParam(defaultValue = "") String q) {
    return service.searchCircles(userToken(authorization), q);
  }

  @PostMapping("/circles/{id}/join")
  Map<String, Object> joinCircle(@RequestHeader("Authorization") String authorization, @PathVariable String id, @RequestBody CircleJoinRequest request) {
    service.joinCircle(userToken(authorization), id, request);
    return Map.of("state", service.state());
  }

  @PostMapping("/admin/login")
  AdminAuthResponse adminLogin(@RequestBody AdminLoginRequest request) {
    return service.adminLogin(request);
  }

  @PostMapping("/admin/matches")
  Map<String, Object> createMatch(@RequestHeader("Authorization") String authorization, @RequestBody MatchRequest request) {
    service.requireAdmin(userToken(authorization));
    service.createMatch(request);
    return Map.of("state", service.state());
  }

  @PutMapping("/admin/matches/{id}")
  Map<String, Object> updateMatch(@RequestHeader("Authorization") String authorization, @PathVariable String id, @RequestBody MatchRequest request) {
    service.requireAdmin(userToken(authorization));
    service.updateMatch(id, request);
    return Map.of("state", service.state());
  }

  @PostMapping("/admin/matches/{id}/settle")
  Map<String, Object> settle(@RequestHeader("Authorization") String authorization, @PathVariable String id, @RequestBody SettleRequest request) {
    service.requireAdmin(userToken(authorization));
    service.settleMatch(id, request);
    return Map.of("state", service.state());
  }

  @DeleteMapping("/admin/users/{id}")
  Map<String, Object> deleteUser(@RequestHeader("Authorization") String authorization, @PathVariable String id) {
    service.requireAdmin(userToken(authorization));
    service.deleteUser(id);
    return Map.of("state", service.state());
  }

  @PutMapping("/admin/users/{id}/beans")
  Map<String, Object> updateUserBeans(@RequestHeader("Authorization") String authorization, @PathVariable String id, @RequestBody UserBeansRequest request) {
    service.requireAdmin(userToken(authorization));
    service.updateUserBeans(id, request);
    return Map.of("state", service.state());
  }

  @DeleteMapping("/admin/circles/{id}")
  Map<String, Object> deleteCircle(@RequestHeader("Authorization") String authorization, @PathVariable String id) {
    service.requireAdmin(userToken(authorization));
    service.deleteCircle(id);
    return Map.of("state", service.state());
  }

  @DeleteMapping("/admin/circles/{circleId}/members/{userId}")
  Map<String, Object> removeCircleMember(@RequestHeader("Authorization") String authorization, @PathVariable String circleId, @PathVariable String userId) {
    service.requireAdmin(userToken(authorization));
    service.removeCircleMember(circleId, userId);
    return Map.of("state", service.state());
  }

  @PostMapping("/admin/reset")
  Map<String, Object> reset(@RequestHeader("Authorization") String authorization) {
    service.requireAdmin(userToken(authorization));
    service.resetSampleData();
    return Map.of("state", service.state());
  }

  @ExceptionHandler(ApiException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  Map<String, String> apiError(ApiException error) {
    return Map.of("error", error.getMessage());
  }

  private String userToken(String authorization) {
    if (authorization == null || !authorization.startsWith("Bearer ")) {
      throw new ApiException("请先登录。");
    }
    return authorization.substring("Bearer ".length()).trim();
  }
}

@Service
class AppService {
  private static final SecureRandom RANDOM = new SecureRandom();
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final TypeReference<Map<String, BigDecimal>> RATE_MAP_TYPE = new TypeReference<>() {};
  private static final List<String> RESULT_PICKS = List.of("home", "draw", "away");
  private static final List<String> SCORE_PICKS = List.of(
      "1-0", "2-0", "2-1", "3-0", "3-1", "3-2", "4-0", "4-1", "4-2", "5-0", "5-1", "5-2", "win-other",
      "0-0", "1-1", "2-2", "3-3", "draw-other",
      "0-1", "0-2", "1-2", "0-3", "1-3", "2-3", "0-4", "1-4", "2-4", "0-5", "1-5", "2-5", "lose-other");
  private static final List<String> GOALS_PICKS = List.of("0", "1", "2", "3", "4", "5", "6", "7+");
  private static final Map<String, BigDecimal> DEFAULT_SCORE_RATES = rateDefaults(
      "1-0", "14.0", "2-0", "25.0", "2-1", "13.0", "3-0", "60.0", "3-1", "39.0", "3-2", "42.0",
      "4-0", "150.0", "4-1", "100.0", "4-2", "100.0", "5-0", "300.0", "5-1", "250.0", "5-2", "250.0", "win-other", "120.0",
      "0-0", "13.0", "1-1", "7.0", "2-2", "15.0", "3-3", "60.0", "draw-other", "300.0",
      "0-1", "7.0", "0-2", "7.5", "1-2", "6.5", "0-3", "12.5", "1-3", "11.5", "2-3", "22.0",
      "0-4", "27.0", "1-4", "25.0", "2-4", "55.0", "0-5", "55.0", "1-5", "65.0", "2-5", "120.0", "lose-other", "45.0");
  private static final Map<String, BigDecimal> DEFAULT_GOALS_RATES = rateDefaults(
      "0", "13.0", "1", "5.0", "2", "3.6", "3", "3.35", "4", "5.25", "5", "9.25", "6", "16.0", "7+", "25.0");
  private final JdbcTemplate jdbc;
  private final String adminUsername;
  private final String adminPassword;
  private final int tokenHours;

  AppService(
      JdbcTemplate jdbc,
      @Value("${app.admin-username}") String adminUsername,
      @Value("${app.admin-password}") String adminPassword,
      @Value("${app.token-hours}") int tokenHours) {
    this.jdbc = jdbc;
    this.adminUsername = normalizeAdminUsername(adminUsername);
    this.adminPassword = adminPassword;
    this.tokenHours = tokenHours;
  }

  @PostConstruct
  void ensureSchema() {
    createCircleTablesIfMissing();
    addColumnIfMissing("matches", "rate_scores_json", "TEXT NULL");
    addColumnIfMissing("matches", "rate_goals_json", "TEXT NULL");
    addColumnIfMissing("matches", "final_home_score", "INT NULL");
    addColumnIfMissing("matches", "final_away_score", "INT NULL");
    addColumnIfMissing("guesses", "play_type", "VARCHAR(16) NOT NULL DEFAULT 'result'");
    addColumnIfMissing("settlements", "play_type", "VARCHAR(16) NOT NULL DEFAULT 'result'");
    addColumnIfMissing("settlements", "final_value", "VARCHAR(16) NOT NULL DEFAULT ''");
    replaceGuessUniqueIndex();
  }

  AppState state() {
    return new AppState(users(), matches(), guesses(), settlements(), circles(), circleMembers());
  }

  @Transactional
  AuthResponse register(RegisterRequest request) {
    String username = normalizeUsername(request.username());
    String password = requirePassword(request.password());
    String nickname = text(request.nickname()).isEmpty() ? username : text(request.nickname());
    if (nickname.length() > 16) throw new ApiException("昵称最多 16 个字符。");
    String avatar = normalizeAvatar(request.avatar());
    String salt = randomToken(18);
    String userId = id("user");

    try {
      jdbc.update(
          "INSERT INTO users (id, username, password_hash, salt, nickname, avatar, beans) VALUES (?, ?, ?, ?, ?, ?, 1000)",
          userId, username, hashPassword(password, salt), salt, nickname, avatar);
    } catch (DuplicateKeyException error) {
      throw new ApiException("用户名已存在。");
    }

    String token = issueToken(userId, "USER");
    return new AuthResponse(token, findUser(userId).orElseThrow(), state());
  }

  AuthResponse login(LoginRequest request) {
    String username = normalizeUsername(request.username());
    String password = requirePassword(request.password());
    DbUser user = jdbc.query(
        "SELECT * FROM users WHERE username = ?",
        (rs, rowNum) -> new DbUser(rs.getString("id"), rs.getString("password_hash"), rs.getString("salt")),
        username).stream().findFirst().orElseThrow(() -> new ApiException("用户名或密码错误。"));

    if (!user.passwordHash().equals(hashPassword(password, user.salt()))) {
      throw new ApiException("用户名或密码错误。");
    }

    String token = issueToken(user.id(), "USER");
    return new AuthResponse(token, findUser(user.id()).orElseThrow(), state());
  }

  @Transactional
  void createCircle(String token, CircleRequest request) {
    String userId = requireUser(token);
    String name = requireCircleName(request.name());
    String passcode = requirePasscode(request.passcode());
    String salt = randomToken(18);
    String circleId = id("circle");

    try {
      jdbc.update(
          "INSERT INTO circles (id, name, passcode_hash, salt, owner_user_id) VALUES (?, ?, ?, ?, ?)",
          circleId, name, hashPassword(passcode, salt), salt, userId);
      jdbc.update("INSERT INTO circle_members (circle_id, user_id) VALUES (?, ?)", circleId, userId);
    } catch (DuplicateKeyException error) {
      throw new ApiException("圈子名称已存在，换一个更好认的名字吧。");
    }
  }

  List<CircleSearchView> searchCircles(String token, String query) {
    String userId = requireUser(token);
    String keyword = text(query);
    if (keyword.length() < 1) throw new ApiException("请输入圈子名称再搜索。");
    String like = "%" + keyword + "%";

    return jdbc.query(
        """
        SELECT c.id, c.name, c.owner_user_id, c.created_at,
          COUNT(cm.user_id) AS member_count,
          SUM(CASE WHEN cm.user_id = ? THEN 1 ELSE 0 END) AS joined
        FROM circles c
        LEFT JOIN circle_members cm ON cm.circle_id = c.id
        WHERE c.name LIKE ?
        GROUP BY c.id, c.name, c.owner_user_id, c.created_at
        ORDER BY c.created_at DESC
        LIMIT 12
        """,
        (rs, rowNum) -> new CircleSearchView(rs.getString("id"), rs.getString("name"), rs.getString("owner_user_id"),
            rs.getInt("member_count"), rs.getInt("joined") > 0, rs.getTimestamp("created_at").toLocalDateTime().toString()),
        userId, like);
  }

  @Transactional
  void joinCircle(String token, String circleId, CircleJoinRequest request) {
    String userId = requireUser(token);
    CircleSecret circle = findCircleSecret(text(circleId)).orElseThrow(() -> new ApiException("圈子不存在。"));
    String passcode = requirePasscode(request.passcode());
    if (!circle.passcodeHash().equals(hashPassword(passcode, circle.salt()))) {
      throw new ApiException("圈子口令不正确。");
    }

    try {
      jdbc.update("INSERT INTO circle_members (circle_id, user_id) VALUES (?, ?)", circle.id(), userId);
    } catch (DuplicateKeyException error) {
      throw new ApiException("你已经在这个圈子里了。");
    }
  }

  String adminLogin(String password) {
    if (!adminPassword.equals(String.valueOf(password))) {
      throw new ApiException("管理密码不正确。");
    }
    return issueToken(null, "ADMIN");
  }

  AdminAuthResponse adminLogin(AdminLoginRequest request) {
    String username = normalizeAdminUsername(request.username());
    if (!adminUsername.equals(username) || !adminPassword.equals(String.valueOf(request.password()))) {
      throw new ApiException("Admin username or password is incorrect.");
    }
    return new AdminAuthResponse(issueToken(null, "ADMIN"), state());
  }

  String requireUser(String token) {
    TokenRecord record = readToken(token);
    if (!"USER".equals(record.role()) || record.userId() == null) {
      throw new ApiException("请先使用用户账号登录。");
    }
    return record.userId();
  }

  void requireAdmin(String token) {
    TokenRecord record = readToken(token);
    if (!"ADMIN".equals(record.role())) {
      throw new ApiException("后台登录已失效，请重新输入管理密码。");
    }
  }

  @Transactional
  void createGuess(String token, GuessRequest request) {
    String userId = requireUser(token);
    String matchId = text(request.matchId());
    String playType = validatePlayType(request.playType());
    String pick = validatePick(playType, request.pick());
    int stake = Optional.ofNullable(request.stake()).orElse(0);
    if (stake <= 0) throw new ApiException("请输入正整数快乐豆数量。");

    UserView user = findUser(userId).orElseThrow(() -> new ApiException("用户不存在。"));
    MatchView match = findMatch(matchId).orElseThrow(() -> new ApiException("比赛不存在。"));
    if ("settled".equals(match.status())) throw new ApiException("本场已经完成结算，不能继续参与竞猜。");
    if (stake > user.beans()) throw new ApiException("快乐豆余额不足。");

    BigDecimal rate = rateForPick(match.rates(), playType, pick);

    try {
      jdbc.update("UPDATE users SET beans = beans - ? WHERE id = ?", stake, userId);
      jdbc.update(
          "INSERT INTO guesses (id, user_id, match_id, play_type, pick, stake, rate, status, result, delta) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', '', ?)",
          id("guess"), userId, matchId, playType, pick, stake, rate, -stake);
    } catch (DuplicateKeyException error) {
      throw new ApiException("同一场比赛的同一玩法只能确认一次竞猜。");
    }
  }

  void createMatch(MatchRequest request) {
    MatchRequest clean = validateMatchRequest(request);

    jdbc.update(
        "INSERT INTO matches (id, home_team, away_team, kickoff, rate_home, rate_draw, rate_away, rate_scores_json, rate_goals_json, status, final_result) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', '')",
        id("match"), clean.homeTeam(), clean.awayTeam(), clean.kickoff().replace('T', ' '), clean.rates().home(), clean.rates().draw(), clean.rates().away(),
        ratesJson(clean.rates().scores()), ratesJson(clean.rates().goals()));
  }

  @Transactional
  void updateMatch(String matchId, MatchRequest request) {
    MatchView match = findMatch(text(matchId)).orElseThrow(() -> new ApiException("比赛不存在。"));
    if ("settled".equals(match.status())) throw new ApiException("已结算的比赛不能修改。");
    MatchRequest clean = validateMatchRequest(request);

    jdbc.update(
        "UPDATE matches SET home_team = ?, away_team = ?, kickoff = ?, rate_home = ?, rate_draw = ?, rate_away = ?, rate_scores_json = ?, rate_goals_json = ? WHERE id = ?",
        clean.homeTeam(), clean.awayTeam(), clean.kickoff().replace('T', ' '), clean.rates().home(), clean.rates().draw(), clean.rates().away(),
        ratesJson(clean.rates().scores()), ratesJson(clean.rates().goals()), match.id());
  }

  @Transactional
  void settleMatch(String matchId, SettleRequest request) {
    int homeScore = requireScore(request.homeScore(), "主队比分");
    int awayScore = requireScore(request.awayScore(), "客队比分");
    String finalResult = resultFromScore(homeScore, awayScore);
    String finalScore = homeScore + "-" + awayScore;
    String finalGoals = goalsBucket(homeScore + awayScore);
    MatchView match = findMatch(matchId).orElseThrow(() -> new ApiException("比赛不存在。"));
    if ("settled".equals(match.status())) throw new ApiException("本场已经完成结算。");

    List<GuessView> pending = jdbc.query(
        "SELECT * FROM guesses WHERE match_id = ? AND status = 'pending'",
        (rs, rowNum) -> new GuessView(rs.getString("id"), rs.getString("user_id"), rs.getString("match_id"), rs.getString("play_type"), rs.getString("pick"),
            rs.getInt("stake"), rs.getBigDecimal("rate"), rs.getString("status"), rs.getString("result"), rs.getInt("delta"),
            rs.getTimestamp("created_at").toLocalDateTime().toString()),
        matchId);

    for (GuessView guess : pending) {
      String finalValue = switch (guess.playType()) {
        case "result" -> finalResult;
        case "score" -> scorePickFromFinal(finalScore, finalResult);
        case "goals" -> finalGoals;
        default -> "";
      };
      boolean hit = guess.pick().equals(finalValue);
      int reward = hit ? guess.rate().multiply(BigDecimal.valueOf(guess.stake())).setScale(0, RoundingMode.HALF_UP).intValue() : 0;
      int delta = hit ? reward - guess.stake() : -guess.stake();
      if (hit) jdbc.update("UPDATE users SET beans = beans + ? WHERE id = ?", reward, guess.userId());
      jdbc.update("UPDATE guesses SET status = 'settled', result = ?, delta = ? WHERE id = ?", hit ? "hit" : "miss", delta, guess.id());
      jdbc.update(
          "INSERT INTO settlements (id, user_id, match_id, guess_id, play_type, pick, final_result, final_value, delta) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          id("settlement"), guess.userId(), matchId, guess.id(), guess.playType(), guess.pick(), finalResult, finalValue, delta);
    }

    jdbc.update("UPDATE matches SET status = 'settled', final_result = ?, final_home_score = ?, final_away_score = ? WHERE id = ?", finalResult, homeScore, awayScore, matchId);
  }

  @Transactional
  void resetSampleData() {
    jdbc.update("DELETE FROM settlements");
    jdbc.update("DELETE FROM guesses");
    jdbc.update("UPDATE users SET beans = 1000");
    jdbc.update("DELETE FROM matches");
  }

  @Transactional
  void deleteUser(String userId) {
    UserView user = findUser(text(userId)).orElseThrow(() -> new ApiException("用户不存在。"));
    jdbc.update("DELETE FROM users WHERE id = ?", user.id());
  }

  @Transactional
  void updateUserBeans(String userId, UserBeansRequest request) {
    UserView user = findUser(text(userId)).orElseThrow(() -> new ApiException("用户不存在。"));
    int beans = Optional.ofNullable(request).map(UserBeansRequest::beans).orElseThrow(() -> new ApiException("请填写快乐豆数量。"));
    if (beans < 0) throw new ApiException("快乐豆不能小于 0。");
    jdbc.update("UPDATE users SET beans = ? WHERE id = ?", beans, user.id());
  }

  @Transactional
  void deleteCircle(String circleId) {
    CircleView circle = findCircle(text(circleId)).orElseThrow(() -> new ApiException("圈子不存在。"));
    jdbc.update("DELETE FROM circles WHERE id = ?", circle.id());
  }

  @Transactional
  void removeCircleMember(String circleId, String userId) {
    CircleView circle = findCircle(text(circleId)).orElseThrow(() -> new ApiException("圈子不存在。"));
    UserView user = findUser(text(userId)).orElseThrow(() -> new ApiException("用户不存在。"));
    if (circle.ownerUserId().equals(user.id())) throw new ApiException("圈主不能直接移出，请删除整个圈子。");
    int removed = jdbc.update("DELETE FROM circle_members WHERE circle_id = ? AND user_id = ?", circle.id(), user.id());
    if (removed == 0) throw new ApiException("该用户不在这个圈子里。");
  }

  private List<UserView> users() {
    return jdbc.query("SELECT id, username, nickname, avatar, beans, created_at, updated_at FROM users ORDER BY beans DESC, nickname ASC",
        (rs, rowNum) -> new UserView(rs.getString("id"), rs.getString("username"), rs.getString("nickname"), rs.getString("avatar"),
            rs.getInt("beans"), rs.getTimestamp("created_at").toLocalDateTime().toString(), rs.getTimestamp("updated_at").toLocalDateTime().toString()));
  }

  private List<MatchView> matches() {
    return jdbc.query("SELECT * FROM matches ORDER BY kickoff ASC",
        (rs, rowNum) -> new MatchView(rs.getString("id"), rs.getString("home_team"), rs.getString("away_team"),
            rs.getTimestamp("kickoff").toLocalDateTime().toString(), new Rates(rs.getBigDecimal("rate_home"), rs.getBigDecimal("rate_draw"),
                rs.getBigDecimal("rate_away"), ratesMap(rs.getString("rate_scores_json"), DEFAULT_SCORE_RATES), ratesMap(rs.getString("rate_goals_json"), DEFAULT_GOALS_RATES)),
            rs.getString("status"), rs.getString("final_result"), optionalInt(rs.getObject("final_home_score")), optionalInt(rs.getObject("final_away_score"))));
  }

  private List<GuessView> guesses() {
    return jdbc.query("SELECT * FROM guesses ORDER BY created_at ASC",
        (rs, rowNum) -> new GuessView(rs.getString("id"), rs.getString("user_id"), rs.getString("match_id"), rs.getString("play_type"), rs.getString("pick"),
            rs.getInt("stake"), rs.getBigDecimal("rate"), rs.getString("status"), rs.getString("result"), rs.getInt("delta"),
            rs.getTimestamp("created_at").toLocalDateTime().toString()));
  }

  private List<SettlementView> settlements() {
    return jdbc.query("SELECT * FROM settlements ORDER BY created_at ASC",
        (rs, rowNum) -> new SettlementView(rs.getString("id"), rs.getString("user_id"), rs.getString("match_id"),
            rs.getString("guess_id"), rs.getString("play_type"), rs.getString("pick"), rs.getString("final_result"), rs.getString("final_value"), rs.getInt("delta"),
            rs.getTimestamp("created_at").toLocalDateTime().toString()));
  }

  private List<CircleView> circles() {
    return jdbc.query(
        """
        SELECT c.id, c.name, c.owner_user_id, c.created_at, COUNT(cm.user_id) AS member_count
        FROM circles c
        LEFT JOIN circle_members cm ON cm.circle_id = c.id
        GROUP BY c.id, c.name, c.owner_user_id, c.created_at
        ORDER BY c.created_at DESC
        """,
        (rs, rowNum) -> new CircleView(rs.getString("id"), rs.getString("name"), rs.getString("owner_user_id"),
            rs.getInt("member_count"), rs.getTimestamp("created_at").toLocalDateTime().toString()));
  }

  private List<CircleMemberView> circleMembers() {
    return jdbc.query("SELECT circle_id, user_id, joined_at FROM circle_members ORDER BY joined_at ASC",
        (rs, rowNum) -> new CircleMemberView(rs.getString("circle_id"), rs.getString("user_id"), rs.getTimestamp("joined_at").toLocalDateTime().toString()));
  }

  private Optional<UserView> findUser(String id) {
    return users().stream().filter(user -> user.id().equals(id)).findFirst();
  }

  private Optional<MatchView> findMatch(String id) {
    return matches().stream().filter(match -> match.id().equals(id)).findFirst();
  }

  private Optional<CircleView> findCircle(String id) {
    return circles().stream().filter(circle -> circle.id().equals(id)).findFirst();
  }

  private Optional<CircleSecret> findCircleSecret(String id) {
    return jdbc.query(
        "SELECT id, passcode_hash, salt FROM circles WHERE id = ?",
        (rs, rowNum) -> new CircleSecret(rs.getString("id"), rs.getString("passcode_hash"), rs.getString("salt")),
        id).stream().findFirst();
  }

  private String issueToken(String userId, String role) {
    String token = randomToken(36);
    jdbc.update("INSERT INTO auth_tokens (id, token_hash, user_id, role, expires_at) VALUES (?, ?, ?, ?, ?)",
        id("token"), sha256(token), userId, role, LocalDateTime.now().plusHours(tokenHours));
    return token;
  }

  private TokenRecord readToken(String token) {
    String tokenHash = sha256(token);
    return jdbc.query(
        "SELECT user_id, role, expires_at FROM auth_tokens WHERE token_hash = ?",
        (rs, rowNum) -> new TokenRecord(rs.getString("user_id"), rs.getString("role"), rs.getTimestamp("expires_at").toLocalDateTime()),
        tokenHash).stream().filter(item -> item.expiresAt().isAfter(LocalDateTime.now())).findFirst()
        .orElseThrow(() -> new ApiException("登录已失效，请重新登录。"));
  }

  private static String normalizeUsername(String value) {
    String username = text(value).toLowerCase();
    if (!username.matches("[a-z0-9_]{3,24}")) throw new ApiException("用户名需为 3-24 位字母、数字或下划线。");
    return username;
  }

  private static String normalizeAdminUsername(String value) {
    String username = text(value).toLowerCase();
    if (!username.matches("[a-z0-9_]{3,24}")) throw new ApiException("Admin username is invalid.");
    return username;
  }

  private static String requirePassword(String value) {
    String password = String.valueOf(value == null ? "" : value);
    if (password.length() < 6 || password.length() > 64) throw new ApiException("密码长度需为 6-64 位。");
    return password;
  }

  private static String normalizeAvatar(String value) {
    String avatar = text(value);
    if (avatar.isEmpty()) return "";
    if (avatar.length() > 500 || !(avatar.startsWith("http://") || avatar.startsWith("https://"))) {
      throw new ApiException("头像链接必须是 http 或 https 图片地址。");
    }
    return avatar;
  }

  private static String requireCircleName(String value) {
    String name = text(value);
    if (name.length() < 2 || name.length() > 24) throw new ApiException("圈子名称需要 2-24 个字符。");
    return name;
  }

  private static String requirePasscode(String value) {
    String passcode = text(value);
    if (passcode.length() < 4 || passcode.length() > 32) throw new ApiException("圈子口令需要 4-32 个字符。");
    return passcode;
  }

  private static String validateResult(String value) {
    String result = text(value);
    if (!RESULT_PICKS.contains(result)) throw new ApiException("赛果不正确。");
    return result;
  }

  private static String validatePlayType(String value) {
    String playType = text(value).isEmpty() ? "result" : text(value);
    if (!List.of("result", "score", "goals").contains(playType)) throw new ApiException("竞猜玩法不正确。");
    return playType;
  }

  private static String validatePick(String playType, String value) {
    String pick = text(value);
    List<String> allowed = switch (playType) {
      case "result" -> RESULT_PICKS;
      case "score" -> SCORE_PICKS;
      case "goals" -> GOALS_PICKS;
      default -> List.of();
    };
    if (!allowed.contains(pick)) throw new ApiException("竞猜选项不正确。");
    return pick;
  }

  private static BigDecimal rateForPick(Rates rates, String playType, String pick) {
    return switch (playType) {
      case "result" -> switch (pick) {
        case "home" -> rates.home();
        case "draw" -> rates.draw();
        case "away" -> rates.away();
        default -> throw new ApiException("赛果不正确。");
      };
      case "score" -> rates.scores().get(pick);
      case "goals" -> rates.goals().get(pick);
      default -> throw new ApiException("竞猜玩法不正确。");
    };
  }

  private static MatchRequest validateMatchRequest(MatchRequest request) {
    String homeTeam = text(request.homeTeam());
    String awayTeam = text(request.awayTeam());
    String kickoff = text(request.kickoff());
    Rates rates = request.rates();
    if (homeTeam.isEmpty() || awayTeam.isEmpty() || kickoff.isEmpty()) throw new ApiException("请填写主队、客队和开赛时间。");
    if (rates == null || !validRate(rates.home()) || !validRate(rates.draw()) || !validRate(rates.away())) {
      throw new ApiException("倍率不能小于 1。");
    }
    Map<String, BigDecimal> scores = validateRateMap(rates.scores(), DEFAULT_SCORE_RATES, SCORE_PICKS);
    Map<String, BigDecimal> goals = validateRateMap(rates.goals(), DEFAULT_GOALS_RATES, GOALS_PICKS);
    return new MatchRequest(homeTeam, awayTeam, kickoff, new Rates(rates.home(), rates.draw(), rates.away(), scores, goals));
  }

  private static Map<String, BigDecimal> validateRateMap(Map<String, BigDecimal> input, Map<String, BigDecimal> defaults, List<String> keys) {
    Map<String, BigDecimal> result = new LinkedHashMap<>();
    for (String key : keys) {
      BigDecimal value = input == null ? defaults.get(key) : input.getOrDefault(key, defaults.get(key));
      if (!validRate(value)) throw new ApiException("倍率不能小于 1。");
      result.put(key, value);
    }
    return result;
  }

  private static String ratesJson(Map<String, BigDecimal> rates) {
    try {
      return JSON.writeValueAsString(rates);
    } catch (Exception error) {
      throw new ApiException("倍率保存失败。");
    }
  }

  private static Map<String, BigDecimal> ratesMap(String json, Map<String, BigDecimal> defaults) {
    if (text(json).isEmpty()) return new LinkedHashMap<>(defaults);
    try {
      Map<String, BigDecimal> parsed = JSON.readValue(json, RATE_MAP_TYPE);
      return validateRateMap(parsed, defaults, List.copyOf(defaults.keySet()));
    } catch (Exception error) {
      return new LinkedHashMap<>(defaults);
    }
  }

  private static Integer optionalInt(Object value) {
    return value == null ? null : ((Number) value).intValue();
  }

  private static int requireScore(Integer score, String label) {
    int value = Optional.ofNullable(score).orElse(-1);
    if (value < 0 || value > 30) throw new ApiException(label + "需为 0-30 的整数。");
    return value;
  }

  private static String resultFromScore(int homeScore, int awayScore) {
    if (homeScore > awayScore) return "home";
    if (homeScore < awayScore) return "away";
    return "draw";
  }

  private static String goalsBucket(int goals) {
    return goals >= 7 ? "7+" : String.valueOf(goals);
  }

  private static String scorePickFromFinal(String finalScore, String finalResult) {
    if (SCORE_PICKS.contains(finalScore)) return finalScore;
    return switch (finalResult) {
      case "home" -> "win-other";
      case "draw" -> "draw-other";
      case "away" -> "lose-other";
      default -> "";
    };
  }

  private static boolean validRate(BigDecimal rate) {
    return rate != null && rate.compareTo(BigDecimal.ONE) >= 0;
  }

  private static Map<String, BigDecimal> rateDefaults(String... pairs) {
    Map<String, BigDecimal> result = new LinkedHashMap<>();
    for (int i = 0; i < pairs.length; i += 2) {
      result.put(pairs[i], new BigDecimal(pairs[i + 1]));
    }
    return result;
  }

  private void addColumnIfMissing(String table, String column, String definition) {
    Integer count = jdbc.queryForObject(
        "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?",
        Integer.class, table, column);
    if (count != null && count == 0) {
      jdbc.execute("ALTER TABLE " + table + " ADD COLUMN " + column + " " + definition);
    }
  }

  private void createCircleTablesIfMissing() {
    jdbc.execute("""
        CREATE TABLE IF NOT EXISTS circles (
          id VARCHAR(64) PRIMARY KEY,
          name VARCHAR(24) NOT NULL UNIQUE,
          passcode_hash VARCHAR(128) NOT NULL,
          salt VARCHAR(64) NOT NULL,
          owner_user_id VARCHAR(64) NOT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_circles_owner (owner_user_id),
          CONSTRAINT fk_circles_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
    jdbc.execute("""
        CREATE TABLE IF NOT EXISTS circle_members (
          circle_id VARCHAR(64) NOT NULL,
          user_id VARCHAR(64) NOT NULL,
          joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (circle_id, user_id),
          INDEX idx_circle_members_user (user_id),
          CONSTRAINT fk_circle_members_circle FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE CASCADE,
          CONSTRAINT fk_circle_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
  }

  private void replaceGuessUniqueIndex() {
    addIndexIfMissing("guesses", "idx_guesses_user", "user_id");
    addIndexIfMissing("guesses", "idx_guesses_match", "match_id");
    Integer oldIndex = jdbc.queryForObject(
        "SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'guesses' AND index_name = 'uk_guess_user_match'",
        Integer.class);
    if (oldIndex != null && oldIndex > 0) jdbc.execute("ALTER TABLE guesses DROP INDEX uk_guess_user_match");
    Integer newIndex = jdbc.queryForObject(
        "SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'guesses' AND index_name = 'uk_guess_user_match_type'",
        Integer.class);
    if (newIndex != null && newIndex == 0) jdbc.execute("ALTER TABLE guesses ADD UNIQUE KEY uk_guess_user_match_type (user_id, match_id, play_type)");
  }

  private void addIndexIfMissing(String table, String index, String columns) {
    Integer count = jdbc.queryForObject(
        "SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?",
        Integer.class, table, index);
    if (count != null && count == 0) {
      jdbc.execute("ALTER TABLE " + table + " ADD INDEX " + index + " (" + columns + ")");
    }
  }

  private static String text(String value) {
    return String.valueOf(value == null ? "" : value).trim();
  }

  private static String id(String prefix) {
    return prefix + "-" + UUID.randomUUID();
  }

  private static String randomToken(int bytes) {
    byte[] raw = new byte[bytes];
    RANDOM.nextBytes(raw);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
  }

  private static String sha256(String value) {
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      return Base64.getEncoder().encodeToString(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (Exception error) {
      throw new ApiException("令牌生成失败。");
    }
  }

  private static String hashPassword(String password, String salt) {
    try {
      PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt.getBytes(StandardCharsets.UTF_8), 120_000, 256);
      byte[] hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
      return Base64.getEncoder().encodeToString(hash);
    } catch (Exception error) {
      throw new ApiException("密码处理失败。");
    }
  }
}

class ApiException extends RuntimeException {
  ApiException(String message) {
    super(message);
  }
}

record LoginRequest(String username, String password) {}
record RegisterRequest(String username, String password, String nickname, String avatar) {}
record AdminLoginRequest(String username, String password) {}
record GuessRequest(String matchId, String playType, String pick, Integer stake) {}
record CircleRequest(String name, String passcode) {}
record CircleJoinRequest(String passcode) {}
record MatchRequest(String homeTeam, String awayTeam, String kickoff, Rates rates) {}
record SettleRequest(Integer homeScore, Integer awayScore) {}
record UserBeansRequest(Integer beans) {}
record Rates(BigDecimal home, BigDecimal draw, BigDecimal away, Map<String, BigDecimal> scores, Map<String, BigDecimal> goals) {}
record AuthResponse(String token, UserView user, AppState state) {}
record AdminAuthResponse(String token, AppState state) {}
record AppState(List<UserView> users, List<MatchView> matches, List<GuessView> guesses, List<SettlementView> settlements, List<CircleView> circles, List<CircleMemberView> circleMembers) {}
record UserView(String id, String username, String nickname, String avatar, int beans, String createdAt, String updatedAt) {}
record MatchView(String id, String homeTeam, String awayTeam, String kickoff, Rates rates, String status, String finalResult, Integer finalHomeScore, Integer finalAwayScore) {}
record GuessView(String id, String userId, String matchId, String playType, String pick, int stake, BigDecimal rate, String status, String result, int delta, String createdAt) {}
record SettlementView(String id, String userId, String matchId, String guessId, String playType, String pick, String finalResult, String finalValue, int delta, String createdAt) {}
record CircleView(String id, String name, String ownerUserId, int memberCount, String createdAt) {}
record CircleMemberView(String circleId, String userId, String joinedAt) {}
record CircleSearchView(String id, String name, String ownerUserId, int memberCount, boolean joined, String createdAt) {}
record CircleSecret(String id, String passcodeHash, String salt) {}
record DbUser(String id, String passwordHash, String salt) {}
record TokenRecord(String userId, String role, LocalDateTime expiresAt) {}
