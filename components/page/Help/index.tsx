'use client';

import type { ReactNode } from 'react';

import { Code, Divider, List, Paper, Stack, Table, Text, Title } from '@mantine/core';

type Row = [string, string];

// 표 한 개: 왼쪽은 상황, 오른쪽은 메모에 쓸 문장
function ExampleTable({ head, rows }: { head: Row; rows: Row[] }) {
  return (
    <Table.ScrollContainer minWidth={480}>
      <Table withTableBorder withColumnBorders verticalSpacing="xs" fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th w="45%">{head[0]}</Table.Th>
            <Table.Th>{head[1]}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map(([a, b]) => (
            <Table.Tr key={a}>
              <Table.Td>{a}</Table.Td>
              <Table.Td>
                <Code>{b}</Code>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function Example({ children }: { children: string }) {
  return (
    <Code block fz="sm">
      {children}
    </Code>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="xs">
      <Title order={4}>{title}</Title>
      {children}
    </Stack>
  );
}

// 도움말: 그림 복원 메모 작성 가이드. 복원 화면의 칩 문장과 같은 말을 쓴다(RedrawGuide의 MEMO_CHIPS·FIX_CHIPS)
export function HelpClient() {
  return (
    <Stack gap="lg" pb={64} maw={820}>
      <Paper withBorder radius="md" p="lg" id="redraw">
        <Stack gap="lg">
          <Stack gap={4}>
            <Title order={2} size="h3">
              그림 복원 · 메모 작성 가이드
            </Title>
            <Text size="sm">
              사진이나 스캔으로 찍은 그림을 깨끗한 인쇄용 그림으로 바꿔 주는 도구예요.
            </Text>
            <Text size="sm">
              <b>메모는 한 줄이면 충분해요.</b> 메모에는 AI가 혼자서는 판단하기 어려운 것만 알려
              주세요.
            </Text>
          </Stack>

          <Section title="먼저 이것만 기억하세요">
            <List type="ordered" size="sm" spacing={4}>
              <List.Item>
                <b>그림 글자 그대로 쓰세요.</b> 점 이름은 그림에 적힌 대문자 그대로 써요. (예:
                부채꼴 CBD)
              </List.Item>
              <List.Item>
                <b>필요한 것만 쓰세요.</b> 길게 쓴다고 더 좋아지지 않아요. 한두 줄이면 됩니다.
              </List.Item>
              <List.Item>
                <b>메모로 알려 줄 것은 세 가지뿐이에요.</b> 어느 부분이 색칠되어 있는지, 흐려서 읽기
                어려운 숫자·글자가 무엇인지, 빠진 점선이 있는지(필요할 때만).
              </List.Item>
              <List.Item>
                <b>그림에 있는 것은 그대로 유지돼요.</b> 평행 표시, 각도 호, 직각 표시, 길이 표시는
                따로 말하지 않아도 돼요.
              </List.Item>
              <List.Item>
                <b>낙서나 얼룩은 자동으로 지워져요.</b> 말하지 않아도 괜찮아요.
              </List.Item>
            </List>
            <Text size="sm" c="dimmed">
              복원 화면의 버튼(칩)을 누르면 아래 문장이 메모에 들어가요. 빈칸(___)만 채우면 돼요.
            </Text>
          </Section>

          <Section title="메모가 필요 없는 그림">
            <Text size="sm">
              색칠된 부분이 없고 글자와 숫자가 또렷하게 보이면 <b>메모 없이</b> 그대로 올려도 돼요.
              메모 칸은 비워 두세요.
            </Text>
          </Section>

          <Divider />

          <Section title="① 색칠된 부분이 있을 때 (가장 중요해요)">
            <Text size="sm">도형 이름으로 쓰는 것이 가장 정확해요.</Text>
            <ExampleTable
              head={['그림의 모습', '이렇게 쓰세요']}
              rows={[
                ['점 O를 중심으로 한 부채꼴이 칠해져 있어요', '부채꼴 ODB가 색칠된 영역이야.'],
                ['정다각형 안에 부채꼴이 칠해져 있어요', '부채꼴 CBD가 색칠된 영역이야.'],
                [
                  '삼각형 안의 사분원 부분만 비어 있어요',
                  '삼각형에서 부채꼴을 제외한 영역이 색칠된 영역이야.',
                ],
                ['원기둥 안의 구가 칠해져 있어요', '원기둥 안 구 3개가 색칠됐어.'],
                [
                  '두 호가 겹쳐 초승달 모양이 칠해져 있어요',
                  '두 호 사이의 초승달 모양이 색칠된 영역이야.',
                ],
              ]}
            />
            <Text size="sm">
              <b>도형 이름이 헷갈리면 &ldquo;어떤 선으로 둘러싸였는지&rdquo;를 풀어서 쓰세요.</b> 이
              방법이 가장 확실해요.
            </Text>
            <Example>선분 OD, 호 DB, 선분 OB로 둘러싸인 부분 전체가 색칠된 영역이야.</Example>
            <List size="sm" spacing={4}>
              <List.Item>
                호가 다른 점(예: C)을 지나가도 괜찮아요. 호 DB 쪽까지 칠해야 하면{' '}
                <Code>호 DB 쪽까지 포함해 줘</Code>라고 덧붙이세요.
              </List.Item>
              <List.Item>
                칠하지 않을 부분이 있으면 말해 주세요.{' '}
                <Code>삼각형 안의 부채꼴 부분은 칠하지 마.</Code>
              </List.Item>
              <List.Item>
                색칠된 부분이 두 군데 이상이면 모두 적어 주세요.{' '}
                <Code>삼각형 ABC와 부채꼴 ODE가 색칠됐어.</Code>
              </List.Item>
            </List>
          </Section>

          <Section title="② 숫자나 글자가 흐려서 읽기 어려울 때">
            <Text size="sm">
              <b>알고 계신 값을 그대로 적어 주세요.</b> 숫자 앞의 얼룩이 마이너스(−)로 잘못 읽히는
              일도 이 한 줄로 막을 수 있어요.
            </Text>
            <ExampleTable
              head={['상황', '이렇게 쓰세요']}
              rows={[
                ['가로축 눈금이 흐려요', '가로축은 3, 5, 7, 9, 11, 13이 있어.'],
                ['세로축 눈금이 흐려요', '세로축은 0, 2, 4, 6, 8, 10, 12가 있어.'],
                ['말풍선 글자가 흐려요', "말풍선 안 글자는 '과수원 A', '과수원 B'야."],
                ['길이·각도 숫자가 흐려요', '각도는 140°, 길이는 12 cm야.'],
              ]}
            />
          </Section>

          <Section title="③ 낙서가 숫자나 글자를 가렸을 때">
            <Text size="sm">
              낙서는 자동으로 지워지지만, <b>낙서에 가려진 글자</b>는 값을 알려 주세요.
            </Text>
            <Example>낙서에 가려진 글자는 세로축 눈금 10이야.</Example>
          </Section>

          <Section title="④ 점선이 빠졌을 때">
            <Text size="sm">
              원본에 점선이 있으면 보통 점선으로 나와요. 점선이 사라졌을 때만 알려 주세요. 반대로
              실선이 점선으로 나오면 &ldquo;선분 OA는 실선이야.&rdquo;처럼 알려 주세요.
            </Text>
            <Example>원기둥 밑면의 뒤쪽 반원은 점선이야.</Example>
          </Section>

          <Section title="⑤ 색칠 방식을 바꾸고 싶을 때">
            <Text size="sm">
              기본은 <b>연한 회색 단색</b>이에요. 다른 모양을 원하면 말해 주세요.
            </Text>
            <Example>색칠은 사선으로 해 줘.</Example>
          </Section>

          <Section title="⑥ 그림이 여러 개일 때">
            <Text size="sm">
              <b>그림은 한 번에 하나씩 올리는 것이 가장 정확해요.</b> 한 장에 여러 개가 있다면 어느
              그림 기준인지 알려 주세요.
            </Text>
            <Example>왼쪽 그림의 삼각형만 색칠된 영역이야.</Example>
          </Section>

          <Divider />

          <Section title="이렇게는 쓰지 마세요">
            <ExampleTable
              head={['쓰지 마세요', '이유']}
              rows={[
                [
                  '화살표 추가해 줘, 눈금 더 그려 줘',
                  '그림에 없는 것은 만들지 않아요. 원본 그대로 복원하는 도구예요.',
                ],
                ['각도가 안 맞으니까 고쳐 줘', '그림은 원본 그대로 두고 깨끗하게만 만들어요.'],
                ['답을 구해 줘, 풀어 줘', '문제를 푸는 도구가 아니에요.'],
                [
                  "'제1사분면만 보이는 그래프야' 같은 개념 설명",
                  '필요 없어요. 오히려 없던 요소가 생길 수 있어요.',
                ],
                ['예쁘게 해 줘, 잘 읽어 줘', '무엇을 어떻게 하라는 것인지 알 수 없어요.'],
              ]}
            />
          </Section>

          <Section title="결과가 마음에 들지 않을 때">
            <Text size="sm">
              어디가 틀렸는지 <b>한 줄만 덧붙여서</b> 다시 만들어 보세요. 미리보기 아래 &lsquo;이럴
              땐 이렇게 덧붙여요&rsquo; 버튼을 누르면 문장이 들어가요.
            </Text>
            <ExampleTable
              head={['틀린 모습', '이렇게 덧붙이세요']}
              rows={[
                ['일부만 칠해졌어요', '부채꼴 ODB 전체를 빠짐없이 색칠해 줘.'],
                [
                  '엉뚱한 곳이 칠해졌어요',
                  '색칠은 선분 OD, 호 DB, 선분 OB로 둘러싸인 부분 안쪽만 해 줘.',
                ],
                ['칠하면 안 될 곳이 칠해졌어요', '삼각형 안의 부채꼴 부분은 칠하지 마.'],
                ['없던 기호가 생겼어요', '원래 그림에 없는 선분 OC의 화살표는 빼 줘.'],
                ['숫자가 틀렸어요', '가로축의 -3은 3으로 고쳐 줘.'],
                ['실선이 점선으로 나왔어요', '선분 OA, OB는 실선이야.'],
                ['점선이 실선으로 나왔어요', '원기둥 밑면의 뒤쪽 반원은 점선이야.'],
              ]}
            />
            <Text size="sm">
              같은 메모로 다시 만들면 비슷한 결과가 나오기 쉬워요.{' '}
              <b>틀린 곳을 바꿔 가며 메모를 고쳐 주세요.</b> 다시 만들 때마다 오늘 남은 횟수가
              하나씩 줄어요. 두세 번 해도 안 되면 지우개로 직접 정리하는 편이 빨라요.
            </Text>
          </Section>

          <Section title="한눈에 보는 체크리스트">
            <List size="sm" spacing={4}>
              <List.Item>색칠이 있나요? → 도형 이름이나 둘러싼 선으로 알려 주세요.</List.Item>
              <List.Item>흐려서 읽기 어려운 숫자가 있나요? → 값을 알려 주세요.</List.Item>
              <List.Item>낙서에 가려진 글자가 있나요? → 값을 알려 주세요.</List.Item>
              <List.Item>점선이 사라졌나요? → 어느 선이 점선인지 알려 주세요.</List.Item>
              <List.Item>
                위에 해당하는 것이 없나요? → 메모 칸은 비워 두고 그대로 올리세요.
              </List.Item>
            </List>
          </Section>
        </Stack>
      </Paper>
    </Stack>
  );
}
