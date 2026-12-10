package com.aura;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
class AnalyticsApplicationTest {
 @Test void calculatesRealMetrics(){
  var answer=new AnalyticsApplication.Message("assistant",200,1,true);
  var human=new AnalyticsApplication.Message("user",0,0,false);
  var result=AnalyticsApplication.summarize(new AnalyticsApplication.Payload(2,List.of(new AnalyticsApplication.Chat("casual",List.of(human,answer)))));
  assertEquals(1,result.get("responses"));assertEquals(200L,result.get("avgLatencyMs"));assertEquals(100L,result.get("positiveRate"));assertEquals(1L,result.get("cacheHits"));
 }
 @Test void emptyMetricsAreDefined(){var result=AnalyticsApplication.summarize(new AnalyticsApplication.Payload(0,List.of()));assertEquals(0,result.get("responses"));assertNull(result.get("positiveRate"));}
}
