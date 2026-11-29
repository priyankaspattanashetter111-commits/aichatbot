package com.aura;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@SpringBootApplication
@RestController
public class AnalyticsApplication {
    public static void main(String[] args) { SpringApplication.run(AnalyticsApplication.class, args); }
    public record Message(String role, long latencyMs, int feedback, boolean cached) {}
    public record Chat(String category, List<Message> messages) {}
    public record Payload(int users, List<Chat> chats) {}

    @GetMapping("/health")
    public Map<String, String> health() { return Map.of("status", "ok", "service", "Spring Boot analytics"); }

    @PostMapping("/aggregate")
    public Map<String, Object> aggregate(@RequestHeader(value="X-Service-Token",defaultValue="") String token, @RequestBody Payload payload) {
        String expected=System.getenv().getOrDefault("INTERNAL_SERVICE_TOKEN", "");
        if(expected.isEmpty() || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8)))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return summarize(payload);
    }

    public static Map<String, Object> summarize(Payload payload) {
        if(payload.chats()==null || payload.users()<0 || payload.chats().stream().anyMatch(c->c.messages()==null))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        List<Message> answers=payload.chats().stream().flatMap(c->c.messages().stream()).filter(m->"assistant".equals(m.role())).toList();
        long rated=answers.stream().filter(m->m.feedback()!=0).count();
        Map<String,Object> result=new LinkedHashMap<>();
        result.put("users",payload.users());result.put("conversations",payload.chats().size());result.put("responses",answers.size());
        result.put("avgLatencyMs",Math.round(answers.stream().mapToLong(Message::latencyMs).average().orElse(0)));
        result.put("positiveRate",rated==0?null:Math.round(100.0*answers.stream().filter(m->m.feedback()==1).count()/rated));
        result.put("cacheHits",answers.stream().filter(Message::cached).count());
        result.put("categories",List.of("casual","professional","creative").stream().map(name->Map.of("name",name,"count",payload.chats().stream().filter(c->name.equals(c.category())).count())).toList());
        return result;
    }
}
